import { useEffect } from "react";

const BASE_URL = "https://sk-college-c7y1.vercel.app";

/**
 * Normalizes a route path against the production base URL.
 * Root "/" resolves to "https://sk-college-c7y1.vercel.app/";
 * other paths resolve to "https://sk-college-c7y1.vercel.app/path".
 */
function buildCanonicalUrl(path) {
  if (!path || path === "/") {
    return `${BASE_URL}/`;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${BASE_URL}${normalized}`;
}

/**
 * Reusable SEO component for updating document head metadata in a React SPA.
 * Manages title, meta description, canonical link, robots directive, and optional JSON-LD.
 */
export default function SEO({
  title,
  description,
  path,
  noindex = false,
  structuredData = null,
}) {
  const serializedStructuredData = structuredData
    ? JSON.stringify(structuredData)
    : null;

  useEffect(() => {
    if (title) {
      document.title = title;
    }

    if (description) {
      let metaDescription = document.querySelector('meta[name="description"]');
      if (!metaDescription) {
        metaDescription = document.createElement("meta");
        metaDescription.setAttribute("name", "description");
        document.head.appendChild(metaDescription);
      }
      metaDescription.setAttribute("content", description);
    }

    let metaRobots = document.querySelector('meta[name="robots"]');
    if (noindex) {
      if (!metaRobots) {
        metaRobots = document.createElement("meta");
        metaRobots.setAttribute("name", "robots");
        document.head.appendChild(metaRobots);
      }
      metaRobots.setAttribute("content", "noindex, nofollow");
    } else if (metaRobots) {
      metaRobots.remove();
    }

    let canonicalLink = document.querySelector('link[rel="canonical"]');
    if (noindex) {
      if (canonicalLink) {
        canonicalLink.remove();
      }
    } else {
      const targetPath =
        path !== undefined
          ? path
          : typeof window !== "undefined"
          ? window.location.pathname
          : "/";
      const canonicalUrl = buildCanonicalUrl(targetPath);
      if (!canonicalLink) {
        canonicalLink = document.createElement("link");
        canonicalLink.setAttribute("rel", "canonical");
        document.head.appendChild(canonicalLink);
      }
      canonicalLink.setAttribute("href", canonicalUrl);
    }

    const scriptId = "sk-college-structured-data";
    let ldScript = document.getElementById(scriptId);
    if (serializedStructuredData) {
      if (!ldScript) {
        ldScript = document.createElement("script");
        ldScript.setAttribute("type", "application/ld+json");
        ldScript.setAttribute("id", scriptId);
        document.head.appendChild(ldScript);
      }
      ldScript.textContent = serializedStructuredData;
    } else if (ldScript) {
      ldScript.remove();
    }

    return () => {
      if (serializedStructuredData) {
        const existingScript = document.getElementById(scriptId);
        if (existingScript) {
          existingScript.remove();
        }
      }
    };
  }, [title, description, path, noindex, serializedStructuredData]);

  return null;
}
