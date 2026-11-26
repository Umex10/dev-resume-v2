import { Issue, parseMarkdown } from "./parser";

const OWNER = process.env.OWNER || "Umex10";
const REP = process.env.REP || "dsa-exercises";
const BRANCH = process.env.BRANCH || "main";
const TK = process.env.TK;

// One GitHub API call lists the whole repository; file contents come from
// raw.githubusercontent.com, which does not count against the API rate limit.
const REVALIDATE = 3600;

type TreeEntry = { path: string; type: "blob" | "tree" };

const apiHeaders = (): HeadersInit => ({
    Accept: "application/vnd.github+json",
    ...(TK ? { Authorization: `Bearer ${TK}` } : {}),
});

export const rawUrl = (path: string) =>
    `https://raw.githubusercontent.com/${OWNER}/${REP}/${BRANCH}/${path
        .split("/")
        .map(encodeURIComponent)
        .join("/")}`;

async function fetchTree(): Promise<TreeEntry[]> {
    const res = await fetch(
        `https://api.github.com/repos/${OWNER}/${REP}/git/trees/${BRANCH}?recursive=1`,
        { headers: apiHeaders(), next: { revalidate: REVALIDATE } },
    );
    if (!res.ok) {
        console.error("GitHub tree request failed:", res.status, await res.text());
        return [];
    }
    const json = await res.json();
    return json.tree ?? [];
}

/** Groups the files of every top-level folder: folder name -> file paths. */
function groupByFolder(tree: TreeEntry[]): Map<string, string[]> {
    const folders = new Map<string, string[]>();
    for (const entry of tree) {
        if (entry.type !== "blob") continue;
        const [folder, ...rest] = entry.path.split("/");
        if (rest.length !== 1) continue; // only files directly inside a folder
        if (!folders.has(folder)) folders.set(folder, []);
        folders.get(folder)!.push(entry.path);
    }
    return folders;
}

async function fetchText(path: string): Promise<string> {
    const res = await fetch(rawUrl(path), { next: { revalidate: REVALIDATE } });
    return res.ok ? res.text() : "";
}

async function buildIssue(slug: string, files: string[]): Promise<Issue | null> {
    const md = files.find((f) => f.toLowerCase().endsWith(".md"));
    // Some solutions only exist as numbered attempts (First-Try.txt, New-Try3.txt); use the latest one.
    const java =
        files.find((f) => f.toLowerCase().endsWith(".java")) ??
        files.filter((f) => f.toLowerCase().endsWith(".txt")).sort().at(-1);
    const img = files.find((f) => /\.(png|jpe?g)$/i.test(f));
    if (!md && !java) return null;

    const [rawMd, code] = await Promise.all([
        md ? fetchText(md) : Promise.resolve(""),
        java ? fetchText(java) : Promise.resolve(""),
    ]);
    const parsed = parseMarkdown(rawMd, slug);

    return {
        slug,
        frontmatter: parsed.frontmatter,
        content: parsed.content,
        code,
        imageUrl: img ? rawUrl(img) : undefined,
    };
}

export async function fetchAllIssues(): Promise<Issue[]> {
    const folders = groupByFolder(await fetchTree());
    const issues = await Promise.all(
        [...folders].map(([slug, files]) => buildIssue(slug, files)),
    );
    return issues
        .filter((p): p is Issue => p !== null)
        .sort((a, b) => a.frontmatter.title.localeCompare(b.frontmatter.title));
}

export async function fetchIssueDetails(slug: string): Promise<Issue | null> {
    const files = groupByFolder(await fetchTree()).get(slug);
    return files ? buildIssue(slug, files) : null;
}
