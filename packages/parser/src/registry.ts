import { ParseError, type Language } from "@repolens/shared";
import { GoParser } from "./languages/go.js";
import { PythonParser } from "./languages/python.js";
import { TypeScriptParser } from "./languages/typescript.js";
import type { LanguageParser, ParsedFile, ParseInput } from "./types.js";

/**
 * Routes a {@link ParseInput} to the right {@link LanguageParser}. Plugins
 * register additional backends (Tree-sitter, Python-AST) here without any
 * downstream package needing to know about them.
 */
export class ParserRegistry {
  private readonly byLanguage = new Map<Language, LanguageParser>();

  register(parser: LanguageParser): this {
    for (const lang of parser.languages) {
      this.byLanguage.set(lang, parser);
    }
    return this;
  }

  supports(language: Language): boolean {
    return this.byLanguage.has(language);
  }

  /** Parse one file. Throws a {@link ParseError} the caller can swallow. */
  parse(input: ParseInput): ParsedFile {
    const parser = this.byLanguage.get(input.language);
    if (!parser) {
      throw new ParseError(input.path, `No parser registered for language "${input.language}"`);
    }
    try {
      return parser.parse(input);
    } catch (err) {
      throw new ParseError(input.path, `Failed to parse ${input.path}: ${String(err)}`, err);
    }
  }
}

/** A registry pre-loaded with the TypeScript/JavaScript, Python and Go parsers. */
export function createDefaultRegistry(): ParserRegistry {
  return new ParserRegistry()
    .register(new TypeScriptParser())
    .register(new PythonParser())
    .register(new GoParser());
}
