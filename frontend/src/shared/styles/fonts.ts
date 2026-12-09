import { Alexandria, Poppins } from "next/font/google";

export const alexandriaFont = Alexandria({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "900"],
  display: "swap",
  variable: "--font-google-alexandria",
});

export const poppinsFont = Poppins({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
  variable: "--font-google-poppins",
});

export const fontVariablesClassName = `${alexandriaFont.variable} ${poppinsFont.variable}`;
