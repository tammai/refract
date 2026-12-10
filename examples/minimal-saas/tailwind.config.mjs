/** Tailwind CSS v3 theme configuration extracted from referent */
export default {
  "theme": {
    "extend": {
      "colors": {
        "surface": {
          "canvas": "#ffffff"
        },
        "text": {
          "primary": "#0f172a",
          "secondary": "#475569",
          "inverse": "#f8fafc",
          "link": "#2563eb"
        },
        "border": {
          "default": "#e2e8f0"
        },
        "accent": {
          "primary": "#2563eb",
          "onprimary": "#ffffff",
          "secondary": "#10b981"
        },
        "status": {
          "success": "#16a34a",
          "danger": "#dc2626"
        }
      },
      "fontFamily": {
        "sans": [
          "Inter",
          "-apple-system",
          "sans-serif"
        ],
        "mono": [
          "JetBrains Mono",
          "monospace"
        ]
      },
      "borderRadius": {
        "none": "0px",
        "sm": "4px",
        "md": "8px",
        "lg": "16px",
        "full": "9999px"
      },
      "boxShadow": {
        "sm": "0 1px 2px 0px #0f172a0f",
        "md": "0 8px 24px 0px #0f172a14"
      },
      "spacing": {
        "8px": "8px",
        "12px": "12px",
        "16px": "16px",
        "24px": "24px",
        "32px": "32px",
        "48px": "48px"
      },
      "transitionDuration": {
        "fast": "150ms",
        "normal": "240ms",
        "slow": "320ms"
      },
      "transitionTimingFunction": {
        "default": "cubic-bezier(0.2, 0, 0, 1)",
        "emphasis": "ease-out"
      }
    }
  }
};
