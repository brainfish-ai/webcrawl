if (typeof window !== "undefined") {
  const scope = self as typeof self & {
    MonacoEnvironment?: {
      globalAPI?: boolean;
      getWorker: (moduleId: string, label: string) => Worker;
    };
  };

  if (!scope.MonacoEnvironment) {
    scope.MonacoEnvironment = {
      globalAPI: true,
      getWorker(_moduleId: string, label: string): Worker {
        if (label === "html" || label === "handlebars" || label === "razor") {
          return new Worker(
            new URL("monaco-editor/language/html/html.worker.js", import.meta.url),
            { type: "module" }
          );
        }
        if (label === "css" || label === "scss" || label === "less") {
          return new Worker(
            new URL("monaco-editor/language/css/css.worker.js", import.meta.url),
            { type: "module" }
          );
        }
        if (label === "json") {
          return new Worker(
            new URL("monaco-editor/language/json/json.worker.js", import.meta.url),
            { type: "module" }
          );
        }
        if (label === "typescript" || label === "javascript") {
          return new Worker(
            new URL("monaco-editor/language/typescript/ts.worker.js", import.meta.url),
            { type: "module" }
          );
        }
        return new Worker(
          new URL("monaco-editor/editor/editor.worker.js", import.meta.url),
          { type: "module" }
        );
      },
    };
  }
}

export {};
