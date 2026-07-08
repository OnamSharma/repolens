"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Renders a Mermaid diagram string to SVG on the client. Mermaid is imported
 * dynamically (it's browser-only and heavy) and initialised once with a dark
 * theme that matches the app surface. Parse failures fall back to the raw
 * source rather than crashing the page.
 */
export default function MermaidDiagram({ code }: { code: string }) {
  const rawId = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "dark",
          securityLevel: "loose",
          themeVariables: {
            fontFamily: "ui-sans-serif, system-ui, sans-serif",
            background: "#0b0d12",
            primaryColor: "#161a24",
            primaryTextColor: "#e6e9f0",
            lineColor: "#3a4568",
            primaryBorderColor: "#2b3350",
          },
        });
        const { svg: out } = await mermaid.render(`m-${rawId}`, code);
        if (active) {
          setSvg(out);
          setError(null);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : String(err));
      }
    })();
    return () => {
      active = false;
    };
  }, [code, rawId]);

  if (error) {
    return (
      <pre className="overflow-x-auto rounded-xl border border-border bg-panel p-4 text-xs text-muted">
        {code}
      </pre>
    );
  }

  return (
    <div
      ref={ref}
      className="mermaid-host overflow-auto rounded-xl border border-border bg-panel/40 p-4 [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-w-none"
      dangerouslySetInnerHTML={{ __html: svg || "" }}
    />
  );
}
