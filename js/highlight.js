const escape = value => String(value)
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;');

const words = list => new RegExp(`\\b(?:${list.join('|')})\\b`);

const RULES = {
  python: [
    ['variable', /\b(?:self|cls)\b/g],
    ['type', /\b[A-Z]\w*(?=\s*\()/g],
    ['comment', /#[^\n]*/g],
    ['string', /[rRbBuUfF]{0,2}(?:"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')/g],
    ['decorator', /@[\w.]+/g],
    ['keyword', words(['def','class','return','if','elif','else','for','while','in','not','and','or','import','from','as','with','try','except','finally','raise','pass','break','continue','lambda','global','nonlocal','None','True','False','is','assert','yield','await','async','del'])],
    ['builtin', words(['print','open','len','range','int','str','float','list','dict','set','tuple','input','enumerate','zip','sum','min','max','sorted','reversed','isinstance','super','Exception','ValueError','TypeError','bytes','bytearray','hex','format'])],
    ['function', /[A-Za-z_]\w*(?=\s*\()/g],
    ['number', /\b(?:0[xX][0-9a-fA-F]+|0[bB][01]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b/g],
  ],
  bash: [
    ['comment', /#[^\n]*/g],
    ['string', /"(?:\\.|[^"\\])*"|'[^']*'/g],
    ['variable', /\$(?:\{[^}]*\}|[A-Za-z_]\w*|\d+|[@#?$!*-])/g],
    ['keyword', words(['if','then','else','elif','fi','for','while','until','do','done','case','esac','function','in','select','time','local','export','return','exit','source','alias','unset','readonly','declare','set','shift','trap','eval','exec'])],
    ['command', /(?<=^|\n|\||;|&\s*|\$\(|`)[\w./-]+/g],
    ['flag', /(?<=\s)--?[A-Za-z][\w-]*/g],
    ['number', /\b\d+\b/g],
  ],
  javascript: [
    ['variable', /\b(?:this|super)\b/g],
    ['type', /\b[A-Z]\w*\b/g],
    ['comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//g],
    ['string', /`(?:\\.|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g],
    ['keyword', words(['const','let','var','function','return','if','else','for','while','do','switch','case','break','continue','new','class','extends','import','export','from','as','await','async','try','catch','finally','throw','typeof','instanceof','of','in','null','undefined','true','false','this','super','delete','void','yield'])],
    ['function', /[A-Za-z_$][\w$]*(?=\s*\()/g],
    ['number', /\b(?:0[xX][\da-fA-F]+|\d+(?:\.\d+)?)\b/g],
  ],
  json: [
    ['key', /"(?:\\.|[^"\\])*"(?=\s*:)/g],
    ['string', /"(?:\\.|[^"\\])*"/g],
    ['keyword', words(['true','false','null'])],
    ['number', /-?\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/g],
  ],
  html: [
    ['comment', /<!--[\s\S]*?-->/g],
    ['keyword', /<![^>]*>/g],
    ['tag', /<\/?[A-Za-z][\w-]*/g],
    ['attr', /\b[\w-]+(?==)/g],
    ['string', /"[^"]*"|'[^']*'/g],
    ['variable', /&[a-zA-Z#\d]+;/g],
  ],
  sql: [
    ['comment', /--[^\n]*|\/\*[\s\S]*?\*\//g],
    ['string', /'(?:''|[^'])*'/g],
    ['keyword', /\b(?:select|from|where|insert|update|delete|join|left|right|inner|outer|on|group|by|order|limit|union|and|or|not|null|as|values|into|set|create|table|drop|alter|primary|key|index|having|like|in|is|distinct|count|asc|desc)\b/gi],
    ['number', /\b\d+\b/g],
  ],
};

const plain = [
  ['string', /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g],
  ['number', /\b(?:0x[\da-fA-F]+|\d+(?:\.\d+)?)\b/g],
];
RULES.c = [
  ['comment', /\/\/[^\n]*|\/\*[\s\S]*?\*\//g],
  ['decorator', /#\w+/g],
  ['keyword', words(['if','else','while','do','for','return','break','continue','static','const','typedef','struct','switch','case','sizeof'])],
  ['type', words(['void','char','int','long','short','unsigned','float','double','size_t','NULL'])],
  ['function', /\b\w+(?=\s*\()/g],
  ...plain,
];

RULES.php = [
  ['comment', /\/\/[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\//g],
  ['variable', /\$[A-Za-z_]\w*/g],
  ['keyword', words(['if','else','elseif','while','do','for','foreach','as','switch','case','break','continue','return','function','class','public','private','protected','static','const','new','use','namespace','try','catch','finally','throw','echo','print','isset','empty','unset','true','false','null','require','include','extends','implements'])],
  ['type', words(['int','float','string','bool','array','void','object','mixed','self','parent'])],
  ['function', /\b\w+(?=\s*\()/g],
  ...plain,
];
RULES.http = [
  ['comment', /#[^\n]*/g],
  ['keyword', /\b(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b/g],
  ['attr', /^[A-Za-z][A-Za-z0-9-]*(?=:)/gm],
  ['number', /\b(?:HTTP\/\d(?:\.\d)?|\d{3})\b/g],
  ['string', /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g],
];

RULES.powershell = [
  ['comment', /#[^\n]*/g],
  ['variable', /\$[\w:]+/g],
  ['command', /\b[A-Za-z]+-[\w-]+/g],
  ['flag', /-[A-Za-z]\w*/g],
  ['keyword', /\b(?:if|else|foreach|function|return|in|while|try|catch)\b/gi],
  ...plain,
];

// Sticky expressions start at the current offset, including repeated keywords.
const compiled = new Map();
for (const [language,rules] of Object.entries({...RULES,text:plain})) {
  const tokens=[...rules,['operator',/[=+*<>!&|:]+/g]];
  compiled.set(language,tokens.map(([kind,re])=>[
    kind,new RegExp(re.source,re.ignoreCase?'iy':'y')
  ]));
}

const ALIASES = {
  py: 'python', python3: 'python',
  sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash',
  js: 'javascript', node: 'javascript',
  htm: 'html', xml: 'html',
  jsonc: 'json',
  php3: 'php', html5: 'html',
};

function tokenize(text, rules) {
  let out = '';
  let pos = 0;
  while (pos < text.length) {
    let best = null;
    for (const [kind, regex] of rules) {
      regex.lastIndex = pos;
      const match = regex.exec(text);
      if (match && match.index === pos && (!best || match[0].length > best.match[0].length)) {
        best = {kind, match};
      }
    }
    if (best) {
      out += `<span class="tok-${best.kind}">${escape(best.match[0])}</span>`;
      pos += best.match[0].length;
    } else {
      out += escape(text[pos]);
      pos += 1;
    }
  }
  return out;
}

export function highlightCode(pre) {
  const code = pre.querySelector('code');
  if (!code) return;
  const lang = (pre.dataset.language || '').trim().toLowerCase();
  const rules = compiled.get(ALIASES[lang] || lang) || compiled.get('text');
  code.innerHTML = tokenize(code.textContent, rules);
}
