import process from "node:process";
import { defineConfig, devices } from "@playwright/test";

const webglArgs = ["--enable-unsafe-swiftshader", "--disable-blink-features=WebGPU"];
const webgpuArgs = ["--enable-unsafe-webgpu", "--enable-unsafe-swiftshader"];
if (process.platform === "linux") {
  // Use the same software Vulkan driver for the WebGPU canvas and Chromium's
  // compositor. Forcing only the Dawn adapter can drop the GPU wire instance.
  // https://issues.chromium.org/issues/575926500
  webgpuArgs.push(
    "--use-angle=swiftshader",
    "--use-vulkan=swiftshader",
    "--enable-features=Vulkan"
  );
}

const viewports = [
  ["chromium", "Desktop Chrome"],
  ["mobile-chrome", "Pixel 5"],
];

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 1,
  workers: 1,
  timeout: 45 * 1000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:5001",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    actionTimeout: 20 * 1000,
  },
  projects: [
    ...viewports.map(([name, device]) => ({
      name,
      use: { ...devices[device], channel: "chromium", launchOptions: { args: webglArgs } },
    })),
    ...viewports.map(([name, device]) => ({
      name: `${name}-webgpu`,
      testMatch: ["**/selectionOutline.spec.js", "**/graphiteNight.spec.js"],
      use: { ...devices[device], channel: "chromium", launchOptions: { args: webgpuArgs } },
    })),
  ],
  webServer: {
    command: "npx vite --host 127.0.0.1 --port 5001 --strictPort",
    url: "http://127.0.0.1:5001",
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
});
