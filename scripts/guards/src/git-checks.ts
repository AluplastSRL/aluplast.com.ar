/** File content to inspect. */
export interface TextFile {
    readonly path: string;
    readonly content: string;
}

/** Credential found in a file. The value itself is never returned. */
export interface SecretFinding {
    readonly path: string;
    readonly line: number;
    readonly kind: string;
}

const SECRET_PATTERNS: readonly (readonly [string, RegExp])[] = [
    ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
    ['AWS access key', /\bAKIA[0-9A-Z]{16}\b/],
    ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{40,})/],
    ['Mercado Pago token', /\bAPP_USR-\d{10,}-/],
    ['Brevo key', /\bx(?:key|smtp)sib-[A-Za-z0-9]{20,}/],
    ['Sentry token', /\bsntr(?:ys|yu)_[\w+/=-]{20,}/],
    ['Cloudinary URL', /cloudinary:\/\/\d+:[\w-]+@/],
    [
        'remote database URL',
        /postgres(?:ql)?:\/\/[^\s:/@'"`$]+:(?!\$\{?\w+\}?@)[^\s@'"`]+@(?!(?:127\.0\.0\.1|localhost|host|db)(?:[:/\s'"`]|$))[\w.-]+/
    ]
];

/** Looks for real credentials. Local development database URLs are allowed. */
export function findSecrets({ files }: { readonly files: readonly TextFile[] }): SecretFinding[] {
    return files.flatMap(({ path, content }) =>
        content.split('\n').flatMap((text, index) =>
            SECRET_PATTERNS.filter(([, pattern]) => pattern.test(text)).map(([kind]) => ({
                path,
                line: index + 1,
                kind
            }))
        )
    );
}

const HEADER =
    /^(?:feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(?:\([\w./-]+\))?!?: \S/;
const AUTOMATIC_HEADER = /^(?:Merge |Revert "|fixup! |squash! |amend! )/;
const TOOL = '\\b(?:claude|anthropic|copilot|chatgpt|openai|codex|cursor|gemini)\\b';
const ATTRIBUTION = new RegExp(
    `^co-authored-by:.*${TOOL}|\\bgenerated (?:with|by) \\W*${TOOL}|^claude-session:`,
    'im'
);
const MAX_HEADER = 100;

/** Returns the reasons why a commit message breaks the repository rules. */
export function checkCommitMessage({ message }: { readonly message: string }): string[] {
    // `git commit -v` appends the diff below a scissors line.
    const text = message
        .replace(/^# -+ >8 -+[\s\S]*/m, '')
        .split('\n')
        .filter((line) => !line.startsWith('#'))
        .join('\n')
        .trim();
    const header = text.split('\n')[0] ?? '';
    const isAutomatic = AUTOMATIC_HEADER.test(header);
    const checks: readonly (readonly [boolean, string])[] = [
        [
            !isAutomatic && !HEADER.test(header),
            'The header must follow Conventional Commits: type(scope): description'
        ],
        [
            !isAutomatic && header.length > MAX_HEADER,
            `The header is longer than ${MAX_HEADER} characters`
        ],
        [ATTRIBUTION.test(text), 'Attribution lines to tools or assistants are not allowed']
    ];
    return checks.filter(([failed]) => failed).map(([, reason]) => reason);
}
