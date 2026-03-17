/**
 * @fileoverview placefill 错误定义
 */

import type { FillIssue, FillIssueCode, FillIssueSeverity } from "./types.js";

export interface FillErrorOptions {
  issue?: FillIssue;
  path?: string[];
  severity?: FillIssueSeverity;
}

export class FillError extends Error {
  public readonly code: FillIssueCode;
  public readonly issue?: FillIssue;
  public readonly path: string[];
  public readonly severity: FillIssueSeverity;

  constructor(code: FillIssueCode, message: string, options: FillErrorOptions = {}) {
    super(message);
    this.name = "FillError";
    this.code = code;
    this.issue = options.issue;
    this.path = options.path ?? [];
    this.severity = options.severity ?? "error";

    Object.setPrototypeOf(this, FillError.prototype);
  }
}
