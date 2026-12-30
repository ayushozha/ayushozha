// Refreshes the numbers shown on the profile. A number that cannot be fetched keeps its saved value.
import {readFileSync, writeFileSync} from 'node:fs'
const file = 'assets/stats.json'
const saved = JSON.parse(readFileSync(file))
const headers = {accept: 'application/vnd.github+json', 'user-agent': 'profile-stats'}
if (process.env.GH_TOKEN) headers.authorization = 'Bearer '+process.env.GH_TOKEN
async function get(path) {
  const response = await fetch('https://api.github.com'+path, {headers})
  if (!response.ok) throw new Error(response.status+' for '+path)
  return response.json()
}
async function keep(name, old, read) {
  try {
    const value = await read()
    if (!Number.isInteger(value) || value < 0) throw new Error('unexpected value '+value)
    return value
  } catch (error) {
    console.warn('Kept the saved '+name+':', error.message)
    return old
  }
}
// Merged pull requests by ayushozha, per row of the README table.
const rows = {
  tensorflow: ['tensorflow/tensorflow'],
  openclaw: ['openclaw/openclaw'],
  wasmer: ['wasmerio/wasmer','wasmerio/anybuild','wasmerio/docs.wasmer.io'],
  x402: ['x402-foundation/x402'],
  playwright: ['microsoft/playwright'],
  'tiny-cuda-nn': ['NVlabs/tiny-cuda-nn']
}
async function merged(repos) {
  const query = 'is:pr is:merged author:ayushozha '+repos.map(repo=>'repo:'+repo).join(' ')
  const result = await get('/search/issues?per_page=1&q='+encodeURIComponent(query))
  if (result.incomplete_results) throw new Error('incomplete search')
  return result.total_count
}
const repo = await get('/repos/ayushozha/AdobePremiereProMCP').catch(error=>({error}))
const next = {
  stars: await keep('stars', saved.stars, ()=>repo.error ? Promise.reject(repo.error) : repo.stargazers_count),
  forks: await keep('forks', saved.forks, ()=>repo.error ? Promise.reject(repo.error) : repo.forks_count),
  merged: {}
}
for (const [name,repos] of Object.entries(rows))
  next.merged[name] = await keep(name, saved.merged[name], ()=>merged(repos))
writeFileSync(file, JSON.stringify(next,null,1)+'\n')
