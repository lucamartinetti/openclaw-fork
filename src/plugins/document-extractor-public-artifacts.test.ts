import { beforeEach, describe, expect, it, vi } from "vitest";

const { publicArtifactModule } = vi.hoisted(() => ({
  publicArtifactModule: {} as Record<string, unknown>,
}));

vi.mock("./public-surface-loader.js", () => ({
  loadBundledPluginPublicArtifactModuleSync: vi.fn(() => publicArtifactModule),
  resolveBundledPluginPublicArtifactPath: vi.fn(
    () => "/repo/extensions/fuzzplugin/document-extractor.ts",
  ),
}));

import { loadBundledDocumentExtractorEntriesFromDir } from "./document-extractor-public-artifacts.js";

describe("loadBundledDocumentExtractorEntriesFromDir", () => {
  beforeEach(() => {
    for (const key of Object.keys(publicArtifactModule)) {
      delete publicArtifactModule[key];
    }
  });

  it("skips unreadable bundled document extractors while preserving healthy entries", () => {
    const extract = vi.fn();
    publicArtifactModule.createBrokenDocumentExtractor = () => {
      throw new Error("fuzzplugin native probe failed");
    };
    publicArtifactModule.createFuzzDocumentExtractor = () =>
      Object.create(null, {
        id: {
          enumerable: true,
          get() {
            throw new Error("fuzzplugin extractor id getter failed");
          },
        },
        label: { enumerable: true, value: "Fuzz Document" },
        mimeTypes: { enumerable: true, value: ["application/fuzz"] },
        extract: { enumerable: true, value: vi.fn() },
      });
    publicArtifactModule.createMockDocumentExtractor = () =>
      Object.create(null, {
        id: { enumerable: true, value: "mockplugin" },
        label: { enumerable: true, value: "Mock Document" },
        mimeTypes: { enumerable: true, value: ["application/mock"] },
        autoDetectOrder: { enumerable: true, value: 7 },
        docsUrl: {
          enumerable: true,
          get() {
            throw new Error("mockplugin docsUrl getter failed");
          },
        },
        extract: { enumerable: true, value: extract },
      });

    expect(
      loadBundledDocumentExtractorEntriesFromDir({
        dirName: "fuzzplugin",
        pluginId: "fuzzplugin",
      }),
    ).toStrictEqual([
      {
        id: "mockplugin",
        label: "Mock Document",
        mimeTypes: ["application/mock"],
        autoDetectOrder: 7,
        extract,
        pluginId: "fuzzplugin",
      },
    ]);
  });

  it("surfaces initialization failure when every matching factory throws", () => {
    const cause = new Error("native probe failed");
    publicArtifactModule.createPdfDocumentExtractor = () => {
      throw cause;
    };

    expect(() =>
      loadBundledDocumentExtractorEntriesFromDir({
        dirName: "fuzzplugin",
        pluginId: "fuzzplugin",
      }),
    ).toThrow("Unable to initialize document extractors for plugin fuzzplugin");
  });
});
