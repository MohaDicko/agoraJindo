import { MetadataRoute } from "next"

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Agora Jindo — Caisse Familiale & Généalogie",
    short_name: "Agora Jindo",
    description: "Suivi transparent en temps réel des cotisations familiales et arbre généalogique d'Agora Jindo.",
    start_url: "/",
    display: "standalone",
    background_color: "#faf7f2",
    theme_color: "#1e3a5f",
    icons: [
      {
        src: "/agora-jindo-logo.jpg",
        sizes: "512x512",
        type: "image/jpeg",
      },
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  }
}
