/**
 * Git Handler & Deployment Helper
 * Location: src/utils/gitHandler.ts
 *
 * Provides automated staging, committing, and deployment of EdgeScout agent
 * codebase and telemetry files using a GitHub Personal Access Token (PAT).
 * Uses shell-free execFileSync, strict argument validation, path confinement,
 * and automatic post-push credential scrubbing.
 */

import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";

export interface GitDeploymentOptions {
  /**
   * GitHub Personal Access Token (PAT).
   * If omitted, falls back to GITHUB_TOKEN, GH_PAT, or GITHUB_PAT env vars.
   */
  token?: string;

  /**
   * Target GitHub repository slug or HTTPS URL.
   * Examples:
   * - "username/repository"
   * - "https://github.com/username/repository.git"
   */
  repoUrl?: string;

  /**
   * Target branch name (default: "main").
   */
  branch?: string;

  /**
   * Commit message to apply for this deployment.
   */
  commitMessage?: string;

  /**
   * Git Author Name (default: "EdgeScout Autonomous Agent")
   */
  authorName?: string;

  /**
   * Git Author Email (default: "agent@edgescout.internal")
   */
  authorEmail?: string;

  /**
   * Specific relative file paths to stage. Defaults to ["."] (all files).
   */
  filesToStage?: string[];

  /**
   * Git remote name (default: "origin")
   */
  remoteName?: string;

  /**
   * Whether to push staged & committed files to the remote repository.
   */
  pushToRemote?: boolean;

  /**
   * Working directory root for the repository (default: process.cwd()).
   */
  workingDir?: string;
}

export interface GitDeploymentResult {
  success: boolean;
  initialized: boolean;
  stagedFilesCount: number;
  commitHash?: string;
  commitMessage?: string;
  branch: string;
  pushed: boolean;
  remoteUrlMasked?: string;
  logs: string[];
  error?: string;
}

const VALID_BRANCH_REGEX = /^[a-zA-Z0-9._\/-]{1,128}$/;
const VALID_REMOTE_REGEX = /^[a-zA-Z0-9._-]{1,64}$/;
const VALID_GITHUB_SLUG_REGEX = /^[a-zA-Z0-9_.-]{1,100}\/[a-zA-Z0-9_.-]{1,100}$/;

/**
 * Redacts tokens from log output and error messages to prevent leakage.
 */
function sanitizeOutput(text: string, token?: string): string {
  let cleaned = text;
  if (token && token.trim().length > 0) {
    cleaned = cleaned.split(token).join("[REDACTED_GH_TOKEN]");
    cleaned = cleaned.split(encodeURIComponent(token)).join("[REDACTED_GH_TOKEN]");
  }
  cleaned = cleaned.replace(/gh[pousr]_[a-zA-Z0-9_]{16,}/g, "gh_***REDACTED***");
  cleaned = cleaned.replace(/github_pat_[a-zA-Z0-9_]{20,}/g, "github_pat_***REDACTED***");
  cleaned = cleaned.replace(/x-access-token:[^@]+@/g, "x-access-token:[REDACTED]@");
  return cleaned;
}

function sanitizeGitIdentityValue(value: string, fallback: string, maxLen = 120): string {
  const cleaned = value.replace(/[\r\n\0]/g, "").trim().slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

/**
 * Resolves the GitHub PAT from options or environment variables.
 */
export function resolveGitHubToken(explicitToken?: string): string | undefined {
  if (typeof explicitToken === "string" && explicitToken.trim().length > 0) {
    return explicitToken.trim();
  }
  if (typeof process !== "undefined" && process.env) {
    return process.env.GITHUB_TOKEN || process.env.GH_PAT || process.env.GITHUB_PAT || undefined;
  }
  return undefined;
}

/**
 * Parses and validates a GitHub repository identifier into "owner/repo".
 */
export function normalizeGitHubRepoSlug(repo: string): string {
  const cleanRepo = repo
    .trim()
    .replace(/^https?:\/\/github\.com\//i, "")
    .replace(/^git@github\.com:/i, "")
    .replace(/\.git$/i, "");

  if (!VALID_GITHUB_SLUG_REGEX.test(cleanRepo) || cleanRepo.includes("..")) {
    throw new Error("Invalid GitHub repository format. Expected 'owner/repo' or 'https://github.com/owner/repo.git'.");
  }
  return cleanRepo;
}

/**
 * Formats a clean authenticated GitHub remote URL using the provided PAT.
 */
export function buildAuthenticatedRemoteUrl(repo: string, token: string): string {
  const slug = normalizeGitHubRepoSlug(repo);
  return `https://x-access-token:${encodeURIComponent(token)}@github.com/${slug}.git`;
}

/**
 * Resolves and confines requested stage targets strictly within workingDir.
 */
function resolveSafeStageTargets(cwd: string, filesToStage?: string[]): string[] {
  if (!Array.isArray(filesToStage) || filesToStage.length === 0) {
    return ["."];
  }

  const resolvedBase = path.resolve(cwd);
  const safeTargets: string[] = [];

  for (const rawTarget of filesToStage) {
    if (typeof rawTarget !== "string" || rawTarget.trim().length === 0) {
      throw new Error("Invalid empty file path in filesToStage.");
    }
    const target = rawTarget.trim();
    if (target.startsWith("-") || target.includes("\0")) {
      throw new Error(`Disallowed file path argument: ${target}`);
    }
    const resolvedPath = path.resolve(resolvedBase, target);
    if (
      resolvedPath !== resolvedBase &&
      !resolvedPath.startsWith(resolvedBase + path.sep)
    ) {
      throw new Error(`Path traversal rejected outside workspace: ${target}`);
    }
    const relative = path.relative(resolvedBase, resolvedPath) || ".";
    safeTargets.push(relative);
  }

  return safeTargets;
}

/**
 * Primary deployment helper function.
 * Stages, commits, and optionally pushes current agent files to a GitHub repository
 * using the provided Personal Access Token.
 */
export async function stageAndCommitAgentFiles(
  options: GitDeploymentOptions = {}
): Promise<GitDeploymentResult> {
  const cwd = path.resolve(options.workingDir || process.cwd());
  const branch = (options.branch || "main").trim();
  const remoteName = (options.remoteName || "origin").trim();
  const authorName = sanitizeGitIdentityValue(
    options.authorName || "EdgeScout Autonomous Agent",
    "EdgeScout Autonomous Agent"
  );
  const authorEmail = sanitizeGitIdentityValue(
    options.authorEmail || "agent@edgescout.internal",
    "agent@edgescout.internal"
  );
  const token = resolveGitHubToken(options.token);
  const now = new Date().toISOString();
  const commitMessage = sanitizeGitIdentityValue(
    options.commitMessage ||
      `chore(edgescout): deploy agent files and smart money telemetry [${now}]`,
    `chore(edgescout): deploy agent files [${now}]`,
    500
  );

  const logs: string[] = [];
  let initialized = false;
  let stagedFilesCount = 0;
  let commitHash: string | undefined;
  let pushed = false;
  let remoteUrlMasked: string | undefined;

  const runGit = (args: string[]): string => {
    try {
      const output = execFileSync("git", args, {
        cwd,
        encoding: "utf-8",
        shell: false,
        stdio: ["pipe", "pipe", "pipe"],
      });
      return sanitizeOutput(output, token).trim();
    } catch (err: any) {
      const errOut = err.stderr ? err.stderr.toString() : err.message;
      throw new Error(sanitizeOutput(errOut, token));
    }
  };

  try {
    if (!VALID_BRANCH_REGEX.test(branch) || branch.startsWith("-") || branch.includes("..")) {
      throw new Error("Invalid git branch name.");
    }
    if (!VALID_REMOTE_REGEX.test(remoteName) || remoteName.startsWith("-")) {
      throw new Error("Invalid git remote name.");
    }

    const targets = resolveSafeStageTargets(cwd, options.filesToStage);
    logs.push(`[${now}] Starting EdgeScout agent deployment pipeline at ${cwd}`);

    // Step 1: Ensure Git repository is initialized
    const gitDir = path.join(cwd, ".git");
    if (!fs.existsSync(gitDir)) {
      logs.push(`[Git Init] No .git directory found. Initializing repository on branch '${branch}'...`);
      runGit(["init", "-b", branch]);
      initialized = true;
    } else {
      logs.push(`[Git Init] Existing git repository verified.`);
    }

    // Step 2: Configure safe committer identity
    runGit(["config", "user.name", authorName]);
    runGit(["config", "user.email", authorEmail]);
    logs.push(`[Git Config] Author set to "${authorName} <${authorEmail}>"`);

    // Step 3: Ensure branch is set
    try {
      runGit(["checkout", "-B", branch]);
    } catch {
      // Fallback if fresh repo with no commits yet
    }

    // Step 4: Stage files safely using "--" separator
    logs.push(`[Git Add] Staging files: ${targets.join(", ")}`);
    runGit(["add", "--", ...targets]);

    // Step 5: Check staged status and count
    const statusOutput = runGit(["status", "--porcelain"]);
    const stagedLines = statusOutput
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    stagedFilesCount = stagedLines.length;
    logs.push(`[Git Status] ${stagedFilesCount} file(s) staged for commit.`);

    // Step 6: Commit changes
    if (stagedFilesCount > 0) {
      logs.push(`[Git Commit] Committing changes with message: "${commitMessage}"`);
      runGit(["commit", "-m", commitMessage]);
      commitHash = runGit(["rev-parse", "HEAD"]);
      logs.push(`[Git Commit] Commit finalized: ${commitHash}`);
    } else {
      try {
        commitHash = runGit(["rev-parse", "HEAD"]);
        logs.push(`[Git Commit] Working tree clean. Current HEAD: ${commitHash}`);
      } catch {
        logs.push(`[Git Commit] Working tree clean; repository has no commits yet.`);
      }
    }

    // Step 7: Push to remote if repoUrl and token are available
    const shouldPush = options.pushToRemote !== false && Boolean(options.repoUrl && token);

    if (shouldPush && options.repoUrl && token) {
      const slug = normalizeGitHubRepoSlug(options.repoUrl);
      const authUrl = buildAuthenticatedRemoteUrl(slug, token);
      remoteUrlMasked = `https://github.com/${slug}.git`;

      logs.push(`[Git Remote] Configuring authenticated remote '${remoteName}'...`);
      let remoteExists = false;
      try {
        const existingRemotes = runGit(["remote"]);
        remoteExists = existingRemotes.split("\n").includes(remoteName);
      } catch {
        remoteExists = false;
      }

      if (remoteExists) {
        runGit(["remote", "set-url", remoteName, authUrl]);
      } else {
        runGit(["remote", "add", remoteName, authUrl]);
      }

      logs.push(`[Git Push] Pushing branch '${branch}' to remote '${remoteName}'...`);
      try {
        runGit(["push", "-u", remoteName, branch]);
        pushed = true;
        logs.push(`[Git Push] Successfully pushed to ${remoteUrlMasked} on branch '${branch}'.`);
      } finally {
        // Scrub PAT from .git/config immediately after push attempt
        try {
          runGit(["remote", "set-url", remoteName, remoteUrlMasked]);
        } catch {
          // Best-effort cleanup
        }
      }
    } else if (!token && options.repoUrl) {
      logs.push(`[Git Remote Warning] Target repository provided but no GitHub PAT found. Staged and committed locally.`);
    }

    return {
      success: true,
      initialized,
      stagedFilesCount,
      commitHash,
      commitMessage,
      branch,
      pushed,
      remoteUrlMasked,
      logs,
    };
  } catch (error: any) {
    const errorMsg = sanitizeOutput(error.message || String(error), token);
    logs.push(`[Git Deployment Failure] ${errorMsg}`);
    return {
      success: false,
      initialized,
      stagedFilesCount,
      commitHash,
      commitMessage,
      branch,
      pushed: false,
      remoteUrlMasked,
      logs,
      error: errorMsg,
    };
  }
}

/**
 * Convenient alias for stageAndCommitAgentFiles to match standard deployment syntax.
 */
export const deployAgentFilesToGitHub = stageAndCommitAgentFiles;
