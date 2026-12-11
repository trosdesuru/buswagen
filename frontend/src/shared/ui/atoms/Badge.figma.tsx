import figma from "@figma/code-connect";
import { Badge } from "./Badge";

figma.connect(
  Badge,
  "https://www.figma.com/design/d6egDCGvL6VW5bwF5YdneT/BW-%7C%C2%A0Design-System?node-id=267-226&m=dev",
  {
    props: {
      tone: figma.enum("status", {
        available: "success",
        "on-route": "info",
        warning: "warning",
        destructive: "danger",
        disabled: "neutral",
      }),
      label: figma.string("Label"),
    },
    example: ({ tone, label }) => <Badge tone={tone} label={label} />,
  },
);
