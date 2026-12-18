import type { ToolCategoryId, ToolDefinition } from '../types'

export const CATEGORIES: { id: ToolCategoryId; name: string; description: string }[] = [
  { id: 'json', name: 'JSON & Data', description: 'Format, convert, and inspect structured data' },
  { id: 'api', name: 'API & Network', description: 'HTTP testing and network diagnostics' },
  { id: 'encoding', name: 'Encoding & Decoding', description: 'Base64, URL, JWT, and more' },
  { id: 'security', name: 'Security & Cryptography', description: 'Hashes, HMAC, passwords, certificates' },
  { id: 'text', name: 'Text & Code', description: 'Diff, regex, formatters, and counters' },
  { id: 'database', name: 'Database Utilities', description: 'SQL tools and local SQLite viewer' },
  { id: 'git', name: 'Git & Development', description: 'Git helpers and project utilities' },
  { id: 'blockchain', name: 'Blockchain', description: 'Ethereum address, ABI, and EVM tools' },
  { id: 'web', name: 'Web Development', description: 'CSS, HTML, meta tags, and playgrounds' },
  { id: 'system', name: 'System Utilities', description: 'Ports, processes, and environment' },
  { id: 'generators', name: 'Generators', description: 'Boilerplate and template generators' },
  { id: 'internet', name: 'Internet Tools', description: 'Online lookups when connected' }
]

export const TOOLS: ToolDefinition[] = [
  // JSON & Data
  { id: 'json-formatter', name: 'JSON Formatter', description: 'Pretty print, minify, and validate JSON', category: 'json', keywords: ['json', 'format', 'pretty', 'minify'] },
  { id: 'json-validator', name: 'JSON Validator', description: 'Validate JSON syntax with error locations', category: 'json', keywords: ['json', 'validate', 'syntax'] },
  { id: 'json-to-csv', name: 'JSON to CSV', description: 'Convert JSON arrays to CSV', category: 'json', keywords: ['json', 'csv', 'convert'] },
  { id: 'csv-to-json', name: 'CSV to JSON', description: 'Parse CSV into JSON', category: 'json', keywords: ['csv', 'json', 'parse'] },
  { id: 'json-tree', name: 'JSON Tree Viewer', description: 'Explore nested JSON structures', category: 'json', keywords: ['json', 'tree', 'viewer'] },
  { id: 'xml-formatter', name: 'XML Formatter', description: 'Format and validate XML', category: 'json', keywords: ['xml', 'format'] },
  { id: 'yaml-formatter', name: 'YAML Formatter', description: 'Format YAML and convert to/from JSON', category: 'json', keywords: ['yaml', 'yml', 'json'] },
  { id: 'json-diff', name: 'JSON Diff', description: 'Compare two JSON documents', category: 'json', keywords: ['json', 'diff', 'compare'] },

  // API & Network
  { id: 'api-tester', name: 'API Tester', description: 'Send HTTP requests and inspect responses', category: 'api', keywords: ['http', 'api', 'rest', 'postman'], requiresInternet: true },
  { id: 'header-analyzer', name: 'HTTP Header Analyzer', description: 'Inspect and explain HTTP headers', category: 'api', keywords: ['headers', 'http'] },
  { id: 'url-inspector', name: 'URL Inspector', description: 'Parse and analyze URLs', category: 'api', keywords: ['url', 'parse', 'query'] },
  { id: 'dns-lookup', name: 'DNS Lookup', description: 'Resolve hostnames to IP addresses', category: 'api', keywords: ['dns', 'resolve'], requiresInternet: true },
  { id: 'ip-lookup', name: 'IP Address Lookup', description: 'Show your public IP address', category: 'api', keywords: ['ip', 'public'], requiresInternet: true },
  { id: 'ssl-inspector', name: 'SSL Certificate Inspector', description: 'Inspect TLS certificates', category: 'api', keywords: ['ssl', 'tls', 'cert'], requiresInternet: true },
  { id: 'status-codes', name: 'HTTP Status Codes', description: 'Reference for HTTP status codes', category: 'api', keywords: ['status', 'http', 'codes'] },
  { id: 'webhook-builder', name: 'Webhook Payload Builder', description: 'Build webhook JSON payloads', category: 'api', keywords: ['webhook', 'payload'] },
  { id: 'websocket-client', name: 'WebSocket Client', description: 'Connect and exchange WebSocket messages', category: 'api', keywords: ['websocket', 'ws'], requiresInternet: true },
  { id: 'curl-generator', name: 'cURL Generator', description: 'Generate cURL commands from requests', category: 'api', keywords: ['curl', 'cli'] },
  { id: 'ua-parser', name: 'User-Agent Parser', description: 'Parse User-Agent strings', category: 'api', keywords: ['user-agent', 'ua'] },

  // Encoding
  { id: 'base64', name: 'Base64 Encoder/Decoder', description: 'Encode and decode Base64', category: 'encoding', keywords: ['base64', 'encode', 'decode'] },
  { id: 'url-encode', name: 'URL Encoder/Decoder', description: 'Encode and decode URL components', category: 'encoding', keywords: ['url', 'encode', 'percent'] },
  { id: 'html-entities', name: 'HTML Entity Encoder', description: 'Encode and decode HTML entities', category: 'encoding', keywords: ['html', 'entities'] },
  { id: 'unicode-converter', name: 'Unicode Converter', description: 'Convert between Unicode forms', category: 'encoding', keywords: ['unicode', 'codepoint'] },
  { id: 'number-converter', name: 'Number Base Converter', description: 'Hex, binary, decimal, ASCII converters', category: 'encoding', keywords: ['hex', 'binary', 'decimal', 'ascii'] },
  { id: 'jwt-decoder', name: 'JWT Decoder', description: 'Decode JWT header and payload (no signature verify)', category: 'encoding', keywords: ['jwt', 'token', 'decode'] },
  { id: 'utf8-inspector', name: 'UTF-8 Inspector', description: 'Inspect UTF-8 bytes and code points', category: 'encoding', keywords: ['utf8', 'bytes'] },

  // Security
  { id: 'hash-generator', name: 'Hash Generator', description: 'SHA-256, SHA-512, SHA-1, MD5 hashes', category: 'security', keywords: ['hash', 'sha', 'md5'] },
  { id: 'hmac-generator', name: 'HMAC Generator', description: 'Generate and validate HMAC signatures', category: 'security', keywords: ['hmac', 'mac'] },
  { id: 'password-generator', name: 'Password Generator', description: 'Generate secure random passwords', category: 'security', keywords: ['password', 'random'] },
  { id: 'uuid-generator', name: 'UUID Generator', description: 'Generate and validate UUID v4', category: 'security', keywords: ['uuid', 'guid'] },
  { id: 'password-strength', name: 'Password Strength Analyzer', description: 'Analyze password strength locally', category: 'security', keywords: ['password', 'strength'] },
  { id: 'pem-inspector', name: 'PEM Key Inspector', description: 'Inspect PEM certificates and keys', category: 'security', keywords: ['pem', 'certificate', 'key'] },

  // Text & Code
  { id: 'text-diff', name: 'Text Diff', description: 'Compare two text documents', category: 'text', keywords: ['diff', 'compare'] },
  { id: 'word-counter', name: 'Word & Character Counter', description: 'Count words, characters, and lines', category: 'text', keywords: ['count', 'words', 'characters'] },
  { id: 'case-converter', name: 'Case Converter', description: 'Convert text case styles', category: 'text', keywords: ['case', 'camel', 'snake'] },
  { id: 'find-replace', name: 'Find and Replace', description: 'Find and replace text with regex support', category: 'text', keywords: ['find', 'replace'] },
  { id: 'regex-tester', name: 'Regex Tester', description: 'Test regular expressions safely', category: 'text', keywords: ['regex', 'regexp', 'pattern'] },
  { id: 'markdown-preview', name: 'Markdown Editor', description: 'Edit and preview Markdown', category: 'text', keywords: ['markdown', 'md'] },
  { id: 'lorem-ipsum', name: 'Lorem Ipsum Generator', description: 'Generate placeholder text', category: 'text', keywords: ['lorem', 'ipsum'] },
  { id: 'code-formatter', name: 'Code Formatter', description: 'Format SQL, HTML, CSS, JS, TS', category: 'text', keywords: ['format', 'prettier', 'sql', 'html'] },

  // Database
  { id: 'sql-formatter', name: 'SQL Formatter', description: 'Format and minify SQL', category: 'database', keywords: ['sql', 'format'] },
  { id: 'sql-builder', name: 'SQL Query Builder', description: 'Build SELECT/INSERT/CREATE statements', category: 'database', keywords: ['sql', 'builder', 'query'] },
  { id: 'sql-reference', name: 'SQL Data Type Reference', description: 'Common SQL data types reference', category: 'database', keywords: ['sql', 'types'] },
  { id: 'json-sql', name: 'JSON ↔ SQL', description: 'Convert between JSON and SQL INSERT', category: 'database', keywords: ['json', 'sql', 'insert'] },
  { id: 'sqlite-viewer', name: 'SQLite Database Viewer', description: 'Browse local SQLite databases', category: 'database', keywords: ['sqlite', 'database'] },
  { id: 'csv-import', name: 'CSV Import Preview', description: 'Preview CSV before import', category: 'database', keywords: ['csv', 'import'] },

  // Git
  { id: 'git-commands', name: 'Git Command Generator', description: 'Generate common Git commands', category: 'git', keywords: ['git', 'command'] },
  { id: 'gitignore', name: 'Gitignore Generator', description: 'Generate .gitignore templates', category: 'git', keywords: ['gitignore'] },
  { id: 'commit-helper', name: 'Commit Message Helper', description: 'Craft conventional commit messages', category: 'git', keywords: ['commit', 'conventional'] },
  { id: 'branch-name', name: 'Branch Name Generator', description: 'Generate branch names', category: 'git', keywords: ['branch', 'git'] },
  { id: 'semver', name: 'Semantic Version Generator', description: 'Bump and generate semver', category: 'git', keywords: ['semver', 'version'] },
  { id: 'package-viewer', name: 'Package.json Viewer', description: 'Inspect package.json files', category: 'git', keywords: ['npm', 'package'] },
  { id: 'env-inspector', name: 'Env File Inspector', description: 'Inspect .env files safely', category: 'git', keywords: ['env', 'dotenv'] },
  { id: 'git-inspector', name: 'Git Repository Inspector', description: 'Inspect local Git repositories', category: 'git', keywords: ['git', 'repo', 'log'] },

  // Blockchain
  { id: 'eth-address', name: 'Ethereum Address Tools', description: 'Validate and checksum Ethereum addresses', category: 'blockchain', keywords: ['ethereum', 'address', 'eip55'] },
  { id: 'wei-converter', name: 'Wei / Ether Converter', description: 'Convert Wei, Gwei, and Ether', category: 'blockchain', keywords: ['wei', 'ether', 'gwei'] },
  { id: 'keccak', name: 'Keccak-256 Hash', description: 'Ethereum Keccak-256 hashing', category: 'blockchain', keywords: ['keccak', 'hash'] },
  { id: 'abi-tools', name: 'ABI Encoder/Decoder', description: 'Encode and decode contract ABI data', category: 'blockchain', keywords: ['abi', 'encode', 'decode'] },
  { id: 'function-selector', name: 'Function Selector', description: 'Calculate 4-byte selectors and event topics', category: 'blockchain', keywords: ['selector', 'topic', 'event'] },
  { id: 'erc20-decoder', name: 'ERC-20 / ERC-721 Decoder', description: 'Decode token transfer and approval data', category: 'blockchain', keywords: ['erc20', 'erc721', 'transfer'] },
  { id: 'opcode-ref', name: 'EVM Opcode Reference', description: 'Reference for EVM opcodes', category: 'blockchain', keywords: ['opcode', 'evm'] },

  // Web
  { id: 'color-tools', name: 'Color Tools', description: 'Color picker and converter', category: 'web', keywords: ['color', 'hex', 'rgb'] },
  { id: 'css-generators', name: 'CSS Generators', description: 'Gradient, shadow, and radius generators', category: 'web', keywords: ['css', 'gradient', 'shadow'] },
  { id: 'flexbox', name: 'Flexbox Playground', description: 'Experiment with flexbox layouts', category: 'web', keywords: ['flexbox', 'css'] },
  { id: 'grid-playground', name: 'Grid Playground', description: 'Experiment with CSS grid', category: 'web', keywords: ['grid', 'css'] },
  { id: 'qr-generator', name: 'QR Code Generator', description: 'Generate QR codes locally', category: 'web', keywords: ['qr', 'code'] },
  { id: 'meta-tags', name: 'Meta Tag Generator', description: 'Generate meta and Open Graph tags', category: 'web', keywords: ['meta', 'og', 'seo'] },
  { id: 'robots-sitemap', name: 'Robots.txt & Sitemap', description: 'Generate robots.txt and sitemap XML', category: 'web', keywords: ['robots', 'sitemap'] },
  { id: 'web-minifier', name: 'HTML/CSS/JS Minifier', description: 'Minify web assets', category: 'web', keywords: ['minify', 'html', 'css', 'js'] },

  // System
  { id: 'port-viewer', name: 'Port Usage Viewer', description: 'View listening ports on this machine', category: 'system', keywords: ['port', 'netstat'] },
  { id: 'process-inspector', name: 'Process Inspector', description: 'Inspect running processes', category: 'system', keywords: ['process', 'task'] },
  { id: 'env-viewer', name: 'Environment Variable Viewer', description: 'View system environment variables', category: 'system', keywords: ['env', 'environment'] },
  { id: 'tool-versions', name: 'Dev Tool Version Checker', description: 'Check Node, npm, Git, Python, Java', category: 'system', keywords: ['node', 'npm', 'git', 'python'] },
  { id: 'disk-space', name: 'Disk Space Viewer', description: 'View free disk space', category: 'system', keywords: ['disk', 'space'] },
  { id: 'system-info', name: 'System Information', description: 'View OS and hardware details', category: 'system', keywords: ['system', 'os'] },
  { id: 'file-hash', name: 'File Hash Checker', description: 'Hash local files', category: 'system', keywords: ['hash', 'file', 'checksum'] },
  { id: 'size-converter', name: 'File Size Converter', description: 'Convert between byte units', category: 'system', keywords: ['bytes', 'kb', 'mb'] },
  { id: 'clipboard-history', name: 'App Clipboard History', description: 'History of copied outputs in this app', category: 'system', keywords: ['clipboard'] },

  // Generators
  { id: 'uuid-gen', name: 'UUID Generator', description: 'Bulk UUID generation', category: 'generators', keywords: ['uuid'] },
  { id: 'fake-json', name: 'Sample JSON Generator', description: 'Generate sample JSON data', category: 'generators', keywords: ['json', 'fake', 'sample'] },
  { id: 'boilerplate', name: 'Boilerplate Generators', description: 'HTML, React, Express, Dockerfile templates', category: 'generators', keywords: ['boilerplate', 'template', 'react'] },
  { id: 'readme-license', name: 'README & License Generator', description: 'Generate README and license files', category: 'generators', keywords: ['readme', 'license'] },
  { id: 'api-docs', name: 'API Docs Template', description: 'Generate API documentation templates', category: 'generators', keywords: ['api', 'docs', 'openapi'] },

  // Internet
  { id: 'site-status', name: 'Website Availability', description: 'Check if a website responds', category: 'internet', keywords: ['uptime', 'availability'], requiresInternet: true },
  { id: 'pkg-info', name: 'Package Information', description: 'Fetch public npm package metadata', category: 'internet', keywords: ['npm', 'package'], requiresInternet: true },
  { id: 'github-meta', name: 'GitHub Repository Metadata', description: 'Fetch public GitHub repo metadata', category: 'internet', keywords: ['github', 'repo'], requiresInternet: true }
]

export const APP_VERSION = '1.0.0'
export const APP_NAME = 'DevToolbox X'
