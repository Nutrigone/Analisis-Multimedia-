import { createFileRoute } from "@tanstack/react-router";
import App from "@/forense/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "OpenMedia Forensics" },
      {
        name: "description",
        content:
          "Herramienta forense de análisis multimedia no destructivo: identificación por firma binaria, hashes, metadatos e informes verificables.",
      },
      { property: "og:title", content: "OpenMedia Forensics" },
      {
        property: "og:description",
        content:
          "Análisis técnico no destructivo de imágenes y vídeos con identificación por firma binaria, SHA-256, metadatos e informes verificables.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: App,
});
