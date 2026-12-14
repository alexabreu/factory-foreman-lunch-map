// Creates the starter issues in docs/issues.md on a GitHub repo, in order, with the gh CLI.
// An issue whose title the repo already has (open or closed) is skipped, so it's safe to run again.
//
//   node scripts/create-issues.mjs <owner>/<repo>
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const repo = process.argv[2]
if (!repo || !/^[\w.-]+\/[\w.-]+$/.test(repo)) {
  console.error('Usage: node scripts/create-issues.mjs <owner>/<repo>')
  process.exit(1)
}

/** Each `## Title` heading and the paragraph under it. */
function parseIssues(markdown) {
  return markdown
    .split(/^## /m)
    .slice(1)
    .map((section) => {
      const [title, ...rest] = section.split('\n')
      return { title: title.trim(), body: rest.join('\n').trim() }
    })
}

const issues = parseIssues(readFileSync(new URL('../docs/issues.md', import.meta.url), 'utf8'))
const existing = new Set(
  JSON.parse(
    execFileSync('gh', ['issue', 'list', '--repo', repo, '--state', 'all', '--limit', '1000', '--json', 'title'], {
      encoding: 'utf8',
    }),
  ).map((issue) => issue.title),
)
for (const { title, body } of issues) {
  if (existing.has(title)) {
    console.log(`${title}\n  already exists, skipped`)
    continue
  }
  const url = execFileSync('gh', ['issue', 'create', '--repo', repo, '--title', title, '--body', body], {
    encoding: 'utf8',
  }).trim()
  console.log(`${title}\n  ${url}`)
}
