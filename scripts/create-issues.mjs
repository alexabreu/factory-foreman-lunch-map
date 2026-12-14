// Creates the starter issues in docs/issues.md on a GitHub repo, in order, with the gh CLI.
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
for (const { title, body } of issues) {
  const url = execFileSync('gh', ['issue', 'create', '--repo', repo, '--title', title, '--body', body], {
    encoding: 'utf8',
  }).trim()
  console.log(`${title}\n  ${url}`)
}
