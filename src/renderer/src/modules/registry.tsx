import { lazy, ComponentType } from 'react'

const JsonFormatterTool = lazy(() => import('./json/JsonTools').then((m) => ({ default: m.JsonFormatterTool })))
const JsonValidatorTool = lazy(() => import('./json/JsonTools').then((m) => ({ default: m.JsonValidatorTool })))
const JsonCsvTo = lazy(() => import('./json/JsonTools').then((m) => ({ default: m.JsonToCsvTool })))
const CsvJsonTo = lazy(() => import('./json/JsonTools').then((m) => ({ default: m.CsvToJsonTool })))
const JsonTreeTool = lazy(() => import('./json/JsonTools').then((m) => ({ default: m.JsonTreeTool })))
const XmlFormatterTool = lazy(() => import('./json/JsonTools').then((m) => ({ default: m.XmlFormatterTool })))
const YamlFormatterTool = lazy(() => import('./json/JsonTools').then((m) => ({ default: m.YamlFormatterTool })))
const JsonDiffTool = lazy(() => import('./json/JsonTools').then((m) => ({ default: m.JsonDiffTool })))

const Base64Tool = lazy(() => import('./encoding/EncodingTools').then((m) => ({ default: m.Base64Tool })))
const UrlEncodeTool = lazy(() => import('./encoding/EncodingTools').then((m) => ({ default: m.UrlEncodeTool })))
const HtmlEntitiesTool = lazy(() => import('./encoding/EncodingTools').then((m) => ({ default: m.HtmlEntitiesTool })))
const UnicodeConverterTool = lazy(() => import('./encoding/EncodingTools').then((m) => ({ default: m.UnicodeConverterTool })))
const NumberConverterTool = lazy(() => import('./encoding/EncodingTools').then((m) => ({ default: m.NumberConverterTool })))
const JwtDecoderTool = lazy(() => import('./encoding/EncodingTools').then((m) => ({ default: m.JwtDecoderTool })))
const Utf8InspectorTool = lazy(() => import('./encoding/EncodingTools').then((m) => ({ default: m.Utf8InspectorTool })))

const HashGeneratorTool = lazy(() => import('./security/SecurityTools').then((m) => ({ default: m.HashGeneratorTool })))
const HmacTool = lazy(() => import('./security/SecurityTools').then((m) => ({ default: m.HmacTool })))
const PasswordGeneratorTool = lazy(() => import('./security/SecurityTools').then((m) => ({ default: m.PasswordGeneratorTool })))
const UuidTool = lazy(() => import('./security/SecurityTools').then((m) => ({ default: m.UuidTool })))
const PasswordStrengthTool = lazy(() => import('./security/SecurityTools').then((m) => ({ default: m.PasswordStrengthTool })))
const PemInspectorTool = lazy(() => import('./security/SecurityTools').then((m) => ({ default: m.PemInspectorTool })))

const TextDiffTool = lazy(() => import('./text/TextTools').then((m) => ({ default: m.TextDiffTool })))
const WordCounterTool = lazy(() => import('./text/TextTools').then((m) => ({ default: m.WordCounterTool })))
const CaseConverterTool = lazy(() => import('./text/TextTools').then((m) => ({ default: m.CaseConverterTool })))
const FindReplaceTool = lazy(() => import('./text/TextTools').then((m) => ({ default: m.FindReplaceTool })))
const RegexTesterTool = lazy(() => import('./text/TextTools').then((m) => ({ default: m.RegexTesterTool })))
const MarkdownTool = lazy(() => import('./text/TextTools').then((m) => ({ default: m.MarkdownTool })))
const LoremTool = lazy(() => import('./text/TextTools').then((m) => ({ default: m.LoremTool })))
const CodeFormatterTool = lazy(() => import('./text/TextTools').then((m) => ({ default: m.CodeFormatterTool })))

const ApiTesterTool = lazy(() => import('./api/ApiTools').then((m) => ({ default: m.ApiTesterTool })))
const HeaderAnalyzerTool = lazy(() => import('./api/ApiTools').then((m) => ({ default: m.HeaderAnalyzerTool })))
const UrlInspectorTool = lazy(() => import('./api/ApiTools').then((m) => ({ default: m.UrlInspectorTool })))
const DnsLookupTool = lazy(() => import('./api/ApiTools').then((m) => ({ default: m.DnsLookupTool })))
const IpLookupTool = lazy(() => import('./api/ApiTools').then((m) => ({ default: m.IpLookupTool })))
const SslInspectorTool = lazy(() => import('./api/ApiTools').then((m) => ({ default: m.SslInspectorTool })))
const StatusCodesTool = lazy(() => import('./api/ApiTools').then((m) => ({ default: m.StatusCodesTool })))
const WebhookBuilderTool = lazy(() => import('./api/ApiTools').then((m) => ({ default: m.WebhookBuilderTool })))
const WebSocketClientTool = lazy(() => import('./api/ApiTools').then((m) => ({ default: m.WebSocketClientTool })))
const CurlGeneratorTool = lazy(() => import('./api/ApiTools').then((m) => ({ default: m.CurlGeneratorTool })))
const UserAgentParserTool = lazy(() => import('./api/ApiTools').then((m) => ({ default: m.UserAgentParserTool })))

const SqlFormatterTool = lazy(() => import('./database/DatabaseTools').then((m) => ({ default: m.SqlFormatterTool })))
const SqlBuilderTool = lazy(() => import('./database/DatabaseTools').then((m) => ({ default: m.SqlBuilderTool })))
const SqlReferenceTool = lazy(() => import('./database/DatabaseTools').then((m) => ({ default: m.SqlReferenceTool })))
const JsonSqlTool = lazy(() => import('./database/DatabaseTools').then((m) => ({ default: m.JsonSqlTool })))
const SqliteViewerTool = lazy(() => import('./database/DatabaseTools').then((m) => ({ default: m.SqliteViewerTool })))
const CsvImportTool = lazy(() => import('./database/DatabaseTools').then((m) => ({ default: m.CsvImportTool })))

const GitCommandTool = lazy(() => import('./git/GitTools').then((m) => ({ default: m.GitCommandTool })))
const GitignoreTool = lazy(() => import('./git/GitTools').then((m) => ({ default: m.GitignoreTool })))
const CommitHelperTool = lazy(() => import('./git/GitTools').then((m) => ({ default: m.CommitHelperTool })))
const BranchNameTool = lazy(() => import('./git/GitTools').then((m) => ({ default: m.BranchNameTool })))
const SemverTool = lazy(() => import('./git/GitTools').then((m) => ({ default: m.SemverTool })))
const PackageViewerTool = lazy(() => import('./git/GitTools').then((m) => ({ default: m.PackageViewerTool })))
const EnvInspectorTool = lazy(() => import('./git/GitTools').then((m) => ({ default: m.EnvInspectorTool })))
const GitInspectorTool = lazy(() => import('./git/GitTools').then((m) => ({ default: m.GitInspectorTool })))

const EthAddressTool = lazy(() => import('./blockchain/BlockchainTools').then((m) => ({ default: m.EthAddressTool })))
const WeiConverterTool = lazy(() => import('./blockchain/BlockchainTools').then((m) => ({ default: m.WeiConverterTool })))
const KeccakTool = lazy(() => import('./blockchain/BlockchainTools').then((m) => ({ default: m.KeccakTool })))
const AbiToolsPanel = lazy(() => import('./blockchain/BlockchainTools').then((m) => ({ default: m.AbiToolsPanel })))
const FunctionSelectorTool = lazy(() => import('./blockchain/BlockchainTools').then((m) => ({ default: m.FunctionSelectorTool })))
const ErcDecoderTool = lazy(() => import('./blockchain/BlockchainTools').then((m) => ({ default: m.ErcDecoderTool })))
const OpcodeRefTool = lazy(() => import('./blockchain/BlockchainTools').then((m) => ({ default: m.OpcodeRefTool })))

const ColorToolsPanel = lazy(() => import('./web/WebTools').then((m) => ({ default: m.ColorToolsPanel })))
const CssGeneratorsTool = lazy(() => import('./web/WebTools').then((m) => ({ default: m.CssGeneratorsTool })))
const FlexboxPlayground = lazy(() => import('./web/WebTools').then((m) => ({ default: m.FlexboxPlayground })))
const GridPlayground = lazy(() => import('./web/WebTools').then((m) => ({ default: m.GridPlayground })))
const QrGeneratorTool = lazy(() => import('./web/WebTools').then((m) => ({ default: m.QrGeneratorTool })))
const MetaTagsTool = lazy(() => import('./web/WebTools').then((m) => ({ default: m.MetaTagsTool })))
const RobotsSitemapTool = lazy(() => import('./web/WebTools').then((m) => ({ default: m.RobotsSitemapTool })))
const WebMinifierTool = lazy(() => import('./web/WebTools').then((m) => ({ default: m.WebMinifierTool })))

const PortViewerTool = lazy(() => import('./system/SystemTools').then((m) => ({ default: m.PortViewerTool })))
const ProcessInspectorTool = lazy(() => import('./system/SystemTools').then((m) => ({ default: m.ProcessInspectorTool })))
const EnvViewerTool = lazy(() => import('./system/SystemTools').then((m) => ({ default: m.EnvViewerTool })))
const ToolVersionsTool = lazy(() => import('./system/SystemTools').then((m) => ({ default: m.ToolVersionsTool })))
const DiskSpaceTool = lazy(() => import('./system/SystemTools').then((m) => ({ default: m.DiskSpaceTool })))
const SystemInfoTool = lazy(() => import('./system/SystemTools').then((m) => ({ default: m.SystemInfoTool })))
const FileHashTool = lazy(() => import('./system/SystemTools').then((m) => ({ default: m.FileHashTool })))
const SizeConverterTool = lazy(() => import('./system/SystemTools').then((m) => ({ default: m.SizeConverterTool })))
const ClipboardHistoryTool = lazy(() => import('./system/SystemTools').then((m) => ({ default: m.ClipboardHistoryTool })))

const UuidGenTool = lazy(() => import('./generators/GeneratorTools').then((m) => ({ default: m.UuidGenTool })))
const FakeJsonTool = lazy(() => import('./generators/GeneratorTools').then((m) => ({ default: m.FakeJsonTool })))
const BoilerplateTool = lazy(() => import('./generators/GeneratorTools').then((m) => ({ default: m.BoilerplateTool })))
const ReadmeLicenseTool = lazy(() => import('./generators/GeneratorTools').then((m) => ({ default: m.ReadmeLicenseTool })))
const ApiDocsTool = lazy(() => import('./generators/GeneratorTools').then((m) => ({ default: m.ApiDocsTool })))

const SiteStatusTool = lazy(() => import('./internet/InternetTools').then((m) => ({ default: m.SiteStatusTool })))
const PackageInfoTool = lazy(() => import('./internet/InternetTools').then((m) => ({ default: m.PackageInfoTool })))
const GithubMetaTool = lazy(() => import('./internet/InternetTools').then((m) => ({ default: m.GithubMetaTool })))
const PdfWorkbench = lazy(() => import('./pdf/PdfWorkbench').then((m) => ({ default: m.PdfWorkbench })))

export const TOOL_COMPONENTS: Record<string, ComponentType> = {
  'json-formatter': JsonFormatterTool,
  'json-validator': JsonValidatorTool,
  'json-to-csv': JsonCsvTo,
  'csv-to-json': CsvJsonTo,
  'json-tree': JsonTreeTool,
  'xml-formatter': XmlFormatterTool,
  'yaml-formatter': YamlFormatterTool,
  'json-diff': JsonDiffTool,
  base64: Base64Tool,
  'url-encode': UrlEncodeTool,
  'html-entities': HtmlEntitiesTool,
  'unicode-converter': UnicodeConverterTool,
  'number-converter': NumberConverterTool,
  'jwt-decoder': JwtDecoderTool,
  'utf8-inspector': Utf8InspectorTool,
  'hash-generator': HashGeneratorTool,
  'hmac-generator': HmacTool,
  'password-generator': PasswordGeneratorTool,
  'uuid-generator': UuidTool,
  'password-strength': PasswordStrengthTool,
  'pem-inspector': PemInspectorTool,
  'text-diff': TextDiffTool,
  'word-counter': WordCounterTool,
  'case-converter': CaseConverterTool,
  'find-replace': FindReplaceTool,
  'regex-tester': RegexTesterTool,
  'markdown-preview': MarkdownTool,
  'lorem-ipsum': LoremTool,
  'code-formatter': CodeFormatterTool,
  'api-tester': ApiTesterTool,
  'header-analyzer': HeaderAnalyzerTool,
  'url-inspector': UrlInspectorTool,
  'dns-lookup': DnsLookupTool,
  'ip-lookup': IpLookupTool,
  'ssl-inspector': SslInspectorTool,
  'status-codes': StatusCodesTool,
  'webhook-builder': WebhookBuilderTool,
  'websocket-client': WebSocketClientTool,
  'curl-generator': CurlGeneratorTool,
  'ua-parser': UserAgentParserTool,
  'sql-formatter': SqlFormatterTool,
  'sql-builder': SqlBuilderTool,
  'sql-reference': SqlReferenceTool,
  'json-sql': JsonSqlTool,
  'sqlite-viewer': SqliteViewerTool,
  'csv-import': CsvImportTool,
  'git-commands': GitCommandTool,
  gitignore: GitignoreTool,
  'commit-helper': CommitHelperTool,
  'branch-name': BranchNameTool,
  semver: SemverTool,
  'package-viewer': PackageViewerTool,
  'env-inspector': EnvInspectorTool,
  'git-inspector': GitInspectorTool,
  'eth-address': EthAddressTool,
  'wei-converter': WeiConverterTool,
  keccak: KeccakTool,
  'abi-tools': AbiToolsPanel,
  'function-selector': FunctionSelectorTool,
  'erc20-decoder': ErcDecoderTool,
  'opcode-ref': OpcodeRefTool,
  'color-tools': ColorToolsPanel,
  'css-generators': CssGeneratorsTool,
  flexbox: FlexboxPlayground,
  'grid-playground': GridPlayground,
  'qr-generator': QrGeneratorTool,
  'meta-tags': MetaTagsTool,
  'robots-sitemap': RobotsSitemapTool,
  'web-minifier': WebMinifierTool,
  'port-viewer': PortViewerTool,
  'process-inspector': ProcessInspectorTool,
  'env-viewer': EnvViewerTool,
  'tool-versions': ToolVersionsTool,
  'disk-space': DiskSpaceTool,
  'system-info': SystemInfoTool,
  'file-hash': FileHashTool,
  'size-converter': SizeConverterTool,
  'clipboard-history': ClipboardHistoryTool,
  'uuid-gen': UuidGenTool,
  'fake-json': FakeJsonTool,
  boilerplate: BoilerplateTool,
  'readme-license': ReadmeLicenseTool,
  'api-docs': ApiDocsTool,
  'site-status': SiteStatusTool,
  'pkg-info': PackageInfoTool,
  'github-meta': GithubMetaTool,
  'pdf-merge': PdfWorkbench,
  'pdf-split': PdfWorkbench,
  'pdf-compress': PdfWorkbench,
  'pdf-to-word': PdfWorkbench,
  'pdf-to-powerpoint': PdfWorkbench,
  'pdf-to-excel': PdfWorkbench,
  'word-to-pdf': PdfWorkbench,
  'powerpoint-to-pdf': PdfWorkbench,
  'excel-to-pdf': PdfWorkbench,
  'pdf-edit': PdfWorkbench,
  'pdf-to-jpg': PdfWorkbench,
  'jpg-to-pdf': PdfWorkbench,
  'pdf-sign': PdfWorkbench,
  'pdf-watermark': PdfWorkbench,
  'pdf-rotate': PdfWorkbench,
  'html-to-pdf': PdfWorkbench,
  'pdf-unlock': PdfWorkbench,
  'pdf-protect': PdfWorkbench,
  'pdf-organize': PdfWorkbench,
  'pdf-to-pdfa': PdfWorkbench,
  'pdf-repair': PdfWorkbench,
  'pdf-page-numbers': PdfWorkbench,
  'pdf-scan': PdfWorkbench,
  'pdf-ocr': PdfWorkbench,
  'pdf-compare': PdfWorkbench,
  'pdf-redact': PdfWorkbench,
  'pdf-crop': PdfWorkbench,
  'pdf-forms': PdfWorkbench,
  'pdf-summarize': PdfWorkbench,
  'pdf-translate': PdfWorkbench,
  'pdf-to-markdown': PdfWorkbench,
  'pdf-view': PdfWorkbench,
  'pdf-extract-pages': PdfWorkbench,
  'pdf-remove-pages': PdfWorkbench,
  'pdf-reverse': PdfWorkbench,
  'pdf-blank-page': PdfWorkbench,
  'pdf-duplicate': PdfWorkbench,
  'pdf-alternate-merge': PdfWorkbench,
  'pdf-nup': PdfWorkbench,
  'pdf-booklet': PdfWorkbench,
  'pdf-single-page': PdfWorkbench,
  'pdf-extract-images': PdfWorkbench,
  'pdf-remove-blank': PdfWorkbench,
  'pdf-info': PdfWorkbench,
  'pdf-page-size': PdfWorkbench,
  'pdf-metadata': PdfWorkbench,
  'pdf-remove-metadata': PdfWorkbench,
  'pdf-sanitize': PdfWorkbench,
  'pdf-flatten': PdfWorkbench,
  'pdf-header-footer': PdfWorkbench,
  'pdf-stamp': PdfWorkbench,
  'pdf-bates': PdfWorkbench,
  'pdf-to-png': PdfWorkbench,
  'pdf-to-text': PdfWorkbench,
  'pdf-to-json': PdfWorkbench,
  'pdf-to-csv': PdfWorkbench,
  'markdown-to-pdf': PdfWorkbench,
  'text-to-pdf': PdfWorkbench,
  'csv-to-pdf': PdfWorkbench,
  'json-to-pdf': PdfWorkbench,
  'pdf-grayscale': PdfWorkbench,
  'pdf-invert': PdfWorkbench,
  'pdf-scanner': PdfWorkbench,
  'pdf-add-image': PdfWorkbench,
  'pdf-overlay': PdfWorkbench,
  'pdf-resize': PdfWorkbench,
  'pdfs-to-zip': PdfWorkbench,
  'pdf-attachments': PdfWorkbench,
  'pdf-extract-attachments': PdfWorkbench,
  'pdf-auto-rename': PdfWorkbench,
  'pdf-engines': PdfWorkbench,
  'pdf-split-every': PdfWorkbench,
  'pdf-divide': PdfWorkbench,
  'pdf-posterize': PdfWorkbench,
  'pdf-auto-rotate': PdfWorkbench,
  'pdf-scale': PdfWorkbench,
  'pdf-bookmarks': PdfWorkbench,
  'pdf-add-bookmark': PdfWorkbench,
  'pdf-toc': PdfWorkbench,
  'pdf-javascript': PdfWorkbench,
  'pdf-fonts': PdfWorkbench,
  'pdf-layers': PdfWorkbench,
  'pdf-comments': PdfWorkbench,
  'pdf-remove-annotations': PdfWorkbench,
  'pdf-remove-images': PdfWorkbench,
  'pdf-rasterize': PdfWorkbench,
  'pdf-prepare-ai': PdfWorkbench,
  'pdf-adjust-colors': PdfWorkbench,
  'pdf-background': PdfWorkbench,
  'pdf-replace-color': PdfWorkbench,
  'pdf-to-webp': PdfWorkbench,
  'pdf-to-bmp': PdfWorkbench,
  'pdf-to-tiff': PdfWorkbench,
  'pdf-to-cbz': PdfWorkbench,
  'pdf-to-svg': PdfWorkbench,
  'pdf-permissions': PdfWorkbench,
  'pdf-linearize': PdfWorkbench,
  'pdf-validate': PdfWorkbench,
  'pdf-inspect-json': PdfWorkbench,
  'pdf-optimize': PdfWorkbench,
  'pdf-decompress': PdfWorkbench,
  'pdf-duplex-collate': PdfWorkbench,
  'pdf-page-labels': PdfWorkbench,
  'pdf-unlock-forms': PdfWorkbench,
  'pdf-timestamp': PdfWorkbench,
  'pdf-extract-tables': PdfWorkbench,
  'pdf-to-html': PdfWorkbench,
  'svg-to-pdf': PdfWorkbench,
  'bmp-to-pdf': PdfWorkbench,
  'tiff-to-pdf': PdfWorkbench,
  'heic-to-pdf': PdfWorkbench,
  'png-to-pdf': PdfWorkbench,
  'webp-to-pdf': PdfWorkbench,
  'cbz-to-pdf': PdfWorkbench,
  'xml-to-pdf': PdfWorkbench,
  'rtf-to-pdf': PdfWorkbench,
  'email-to-pdf': PdfWorkbench,
  'odt-to-pdf': PdfWorkbench,
  'ods-to-pdf': PdfWorkbench,
  'odp-to-pdf': PdfWorkbench,
  'epub-to-pdf': PdfWorkbench,
  'fb2-to-pdf': PdfWorkbench,
  'xps-to-pdf': PdfWorkbench,
  'odg-to-pdf': PdfWorkbench,
  'pages-to-pdf': PdfWorkbench,
  'pub-to-pdf': PdfWorkbench,
  'vsd-to-pdf': PdfWorkbench,
  'psd-to-pdf': PdfWorkbench,
  'mobi-to-pdf': PdfWorkbench,
  'wpd-to-pdf': PdfWorkbench,
  'wps-to-pdf': PdfWorkbench,
  'pdf-deskew': PdfWorkbench,
  'pdf-annotate': PdfWorkbench,
  'pdf-filter-text': PdfWorkbench,
  'pdf-filter-rotation': PdfWorkbench,
  'pdf-filter-size': PdfWorkbench,
  'pdf-auto-redact': PdfWorkbench,
  'pdf-split-bookmarks': PdfWorkbench,
  'pdf-to-xml': PdfWorkbench,
  'pdf-check-signature': PdfWorkbench,
  'pdf-remove-signature': PdfWorkbench,
  'pdf-remove-restrictions': PdfWorkbench,
  'pdf-fix-size': PdfWorkbench,
  'pdf-rotate-custom': PdfWorkbench,
  'pdf-form-creator': PdfWorkbench,
  'pdf-edit-attachments': PdfWorkbench,
  'pdf-outline-fonts': PdfWorkbench
}
