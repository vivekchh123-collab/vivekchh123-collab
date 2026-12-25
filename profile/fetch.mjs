import { writeFile, mkdir, readFile } from 'node:fs/promises';
const dir = new URL('./', import.meta.url);
const { username } = JSON.parse(await readFile(new URL('config.json', dir)));
const token = process.env.GITHUB_TOKEN;
if (!token) { console.log('No GITHUB_TOKEN set, skipping fetch (render will use sample data).'); process.exit(0); }

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'user-agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors ?? json));
  return json.data;
}

const { user } = await gql(`query($login:String!){ user(login:$login){
  avatarUrl(size:460) followers{totalCount} pullRequests{totalCount} issues{totalCount}
  contributionsCollection{ totalCommitContributions
    contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount contributionLevel } } } } } }`,
  { login: username });

const repos = []; let cursor = null, page;
do {
  page = (await gql(`query($login:String!,$cursor:String){ user(login:$login){
    repositories(first:100, after:$cursor, ownerAffiliations:OWNER, privacy:PUBLIC, isFork:false){
      pageInfo{hasNextPage endCursor}
      nodes{ stargazerCount languages(first:20){ edges{ size node{name} } } } } } }`,
    { login: username, cursor })).user.repositories;
  repos.push(...page.nodes); cursor = page.pageInfo.endCursor;
} while (page.pageInfo.hasNextPage);

const languages = {};
for (const r of repos) for (const e of r.languages.edges) languages[e.node.name] = (languages[e.node.name] ?? 0) + e.size;
const cc = user.contributionsCollection;
const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];

await mkdir(new URL('data/', dir), { recursive: true });
await writeFile(new URL('data/github.json', dir), JSON.stringify({
  commits: cc.totalCommitContributions, prs: user.pullRequests.totalCount, issues: user.issues.totalCount,
  stars: repos.reduce((n, r) => n + r.stargazerCount, 0), repos: repos.length,
  followers: user.followers.totalCount, total: cc.contributionCalendar.totalContributions, languages,
  weeks: cc.contributionCalendar.weeks.map(w => w.contributionDays.map(d =>
    ({ date: d.date, count: d.contributionCount, level: levels.indexOf(d.contributionLevel) }))),
}, null, 2));
const avatar = await fetch(user.avatarUrl);
if (avatar.ok) await writeFile(new URL('data/avatar.png', dir), Buffer.from(await avatar.arrayBuffer()));
console.log('Saved profile/data/github.json');
