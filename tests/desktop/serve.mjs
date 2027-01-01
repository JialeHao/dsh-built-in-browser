import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'

const page = readFileSync(new URL(process.argv.includes('--demo') ? './demo.html' : './page.html', import.meta.url))
const host = '127.0.0.1'
const server = createServer((request, response) => {
  if (request.method !== 'GET' || request.url !== '/' || request.headers.host !== host + ':' + server.address().port) {
    response.writeHead(404).end()
    return
  }
  response
    .writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Content-Security-Policy':
        "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
    })
    .end(page)
})
server.listen(0, host, () => {
  console.log('DSH 本机测试页 http://' + host + ':' + server.address().port + '/  按 Ctrl+C 停止。')
})
