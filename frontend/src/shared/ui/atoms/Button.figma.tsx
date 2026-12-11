import figma from "@figma/code-connect";
import { Button } from "./Button";

figma.connect(
  Button,
  "https://www.figma.com/design/d6egDCGvL6VW5bwF5YdneT/BW-%7C%C2%A0Design-System?node-id=290-1705",
  {
    props: {
      variant: figma.enum("button", {
        primary: "primary",
        borderless: "borderless",
        "dots-vertical": "dots-vertical",
      }),
      size: figma.enum("size", {
        xs: "xs",
        sm: "sm",
        md: "md",
      }),
      icon: figma.enum("icon", {
        true: true,
        false: false,
      }),
      disabled: figma.enum("status", {
        default: false,
        hover: false,
        disabled: true,
      }),
      isLoading: figma.enum("Loading", {
        false: false,
      }),
      children: figma.string("Label"),
      ariaLabel: figma.enum("button", { "dots-vertical": "Más opciones" }),
    },
    example: ({
      variant,
      size,
      icon,
      disabled,
      isLoading,
      children,
      ariaLabel,
    }) => (
      <Button
        variant={variant}
        size={size}
        icon={icon}
        disabled={disabled}
        isLoading={isLoading}
        aria-label={ariaLabel}
      >
        {children}
      </Button>
    ),
  },
);
