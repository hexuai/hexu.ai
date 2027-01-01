import type { Demo, Pause } from "./scenes.ts";

type Step = {
  label: string;
  slug: string;
  seconds: number;
  theme?: string;
} & (
  | { shot: string; alt: string; gallery?: true }
  | { demo: Demo }
  | { vibe: "full" | "dock" | "menu" | "restore" | "end" }
  | { visualAsk: true }
  | { pause: Pause }
  | { chart: true }
);

export type Chapter = {
  label: string;
  slug: string;
  title: string;
  summary: string;
  guide: string;
  steps: Step[];
};

// Add a chapter here. Screenshot names omit the images/ directory and extension.
// Each step doubles as a manual stop, including when reduced motion is on.
export const tour: Chapter[] = [
  {
    label: "Manager",
    slug: "manager",
    title: "Ask Manager",
    summary: "Hold Ctrl+Space to ask Manager for a setting. Simple requests run as you let go. Follow the radar ping or ask Manager to change it, open Auto-optimize or bring up a timeline. Review saved preferences in Memory.",
    guide: "hexu-ui.md#manager",
    steps: [
      { label: "Voice and radar", slug: "dictation-radar-and-memory", seconds: 12, demo: "manager" },
      { label: "Organize tabs by voice", slug: "organize-tabs-by-voice", seconds: 14, demo: "organize-tabs" },
      { label: "Find a past chat", slug: "find-a-past-chat", seconds: 12, demo: "past-chat" },
      { label: "Installed plugins", slug: "installed-plugins", seconds: 5, shot: "plugins", gallery: true, alt: "User asks pinned Manager to show installed plugins, and Manager lists four enabled plugins with descriptions" },
    ],
  },
  {
    label: "Suspend",
    slug: "suspend-and-resume",
    title: "Suspend an agent, resume it later",
    summary: "Click the pause button in the chat bar or ask Manager. Freeze an agent in memory for a short break, or suspend it to disk and resume after a restart. This is an experiment. It needs a plugin and an app newer than 1.1.14-2.",
    guide: "plugins/agent-freeze/README.md#setup-and-use",
    steps: [
      { label: "Chat bar controls", slug: "pause-menu", seconds: 12, demo: "freeze" },
      { label: "Freeze in memory", slug: "freeze-in-memory", seconds: 8, pause: "memory" },
      { label: "Suspend to disk", slug: "suspend-to-disk", seconds: 10, pause: "disk" },
      { label: "Ask Manager", slug: "manager-freeze", seconds: 6, shot: "manager-freeze", gallery: true, alt: "Manager explains what a session checkpoint keeps, then suspends Checkout totals to disk" },
    ],
  },
  {
    label: "Visual Ask",
    slug: "visual-ask",
    title: "Answer with a drawing",
    summary: "Coding agents can ask questions visually with seven native widgets: Circle & Point annotation, Layout Nudger, 2D Tradeoff Pad, Swipe Diff & Variants, Flow Sketchpad, Priority Board, and Motion Curve.",
    guide: "plugins/visual-ask/README.md#supported-widgets",
    steps: [
      { label: "All 7 native widgets", slug: "visual-ask-widgets", seconds: 10, visualAsk: true },
    ],
  },
  {
    label: "Vibe",
    slug: "vibe-mode",
    title: "Hear your agents work",
    summary: "Each agent gets a groove. Minimize the record to keep listening. Click the orb to restore it or right-click for more options.",
    guide: "hexu-ui.md#vibe-mode",
    steps: [
      { label: "Listen, then go back", slug: "from-vinyl-to-orb", seconds: 7, demo: "vibe" },
      { label: "Try Vibe Mode", slug: "try-vibe-mode", seconds: 5, vibe: "full" },
      { label: "Minimize to the footer", slug: "minimize-to-the-footer", seconds: 4, vibe: "dock" },
      { label: "Open the orb menu", slug: "open-the-orb-menu", seconds: 3, vibe: "menu" },
      { label: "Restore", slug: "restore", seconds: 3, vibe: "restore" },
      { label: "Exit Vibe Mode", slug: "exit-vibe-mode", seconds: 2, vibe: "end" },
    ],
  },
  {
    label: "Dictation",
    slug: "local-dictation",
    title: "Dictate in any chat",
    summary: "Test your microphone and set the hold delay in Settings → Voice. Hold Space in an empty composer to dictate. Hold Ctrl+Space for Manager or use push-to-talk in Vibe Mode.",
    guide: "hexu-ui.md#budgets-and-voice",
    steps: [
      { label: "Test the microphone and set the delay", slug: "set-up-local-dictation", seconds: 9, demo: "dictation" },
      { label: "Choose a local speech model", slug: "choose-a-local-speech-model", seconds: 5, shot: "dictation-models", alt: "The local transcription model picker in Voice settings" },
      { label: "Dictate into the composer", slug: "dictate-into-the-composer", seconds: 5, shot: "dictation", alt: "Live dictation displays part of a spoken checkout request above the chat composer" },
    ],
  },
  {
    label: "Computer Use",
    slug: "computer-use",
    title: "Watch or take over",
    summary: "Pick where the agent works in the 2×2 grid. Take control to check the total yourself, then hand it back to the agent.",
    guide: "hexu-ui.md#computer-use",
    steps: [
      { label: "Take control and hand back", slug: "take-control-and-hand-back", seconds: 8, demo: "cua" },
      { label: "Control the desktop", slug: "control-the-desktop", seconds: 5, shot: "control", alt: "Computer Use shows a calculator on the desktop and the Hand back button" },
    ],
  },
  {
    label: "Hive",
    slug: "hive",
    title: "Trace a Hive run",
    summary: "The development build adds bees and a Text outline. Switch from Activity to Execution timeline. Compare nested tasks and the time spent on each worker and review attempt. Right-click a task to inspect the result or open its chat.",
    guide: "hexu-ui.md#hive",
    steps: [
      { label: "Bees and Text", slug: "hive-text", seconds: 10, demo: "hive-text" },
      { label: "Timeline and task menus", slug: "execution-timeline", seconds: 13, demo: "spydr-timeline" },
      { label: "Run options and vertical tabs", slug: "run-options", seconds: 5, shot: "spydr-launch", alt: "The compact Hive form beside the vertical tabs, with split depth, worker counts and task limits expanded" },
    ],
  },
  {
    label: "Sortie",
    slug: "sortie",
    title: "Watch your machines",
    summary: "Compare CPU and RAM across the fleet. Check a machine’s backend and active profile. Inspect saved hardware and network details for Libvirt machines. Open Sortie Manager in the built-in browser for the full dashboard.",
    guide: "plugins/sortie/README.md#live-stats",
    steps: [
      { label: "Fleet and machine details", slug: "fleet", seconds: 14, demo: "sortie" },
    ],
  },
  {
    label: "Chat",
    slug: "chat",
    title: "See where the time went",
    summary: "Follow the reasoning in a checkout chat. Watch a subagent review overlap two test runs, then check their timing on the ruler. In the vertical rail, collapse a colored tab group and keep Manager pinned above it.",
    guide: "hexu-ui.md#agents-and-changes",
    steps: [
      { label: "Inspect parallel calls", slug: "inspect-parallel-calls", seconds: 8, demo: "timeline" },
      { label: "Vertical tabs and tab groups", slug: "vertical-tabs-and-tab-groups", seconds: 14, demo: "tab-groups" },
    ],
  },
  {
    label: "Split panes",
    slug: "split-panes",
    title: "Put things side by side",
    summary: "Drag an agent, terminal, browser or Computer Use tab to a pane edge to split it. Drop a pane header on another pane’s center to swap them. Press Ctrl+backtick (Cmd+backtick on macOS) to toggle Quick Terminal over the split.",
    guide: "hexu-ui.md#terminals-and-browser-tabs",
    steps: [
      { label: "Split and swap panes", slug: "split-and-swap-panes", seconds: 7, demo: "split" },
      { label: "Drag to split", slug: "drag-to-split", seconds: 4, shot: "split-pane", alt: "Dragging a chat tab to the edge of the current pane" },
      { label: "Swap panes", slug: "swap-panes", seconds: 4, shot: "reorder-pane", alt: "Two chats side by side after swapping pane positions" },
      { label: "Quake-style Quick Terminal", slug: "quake-style-quick-terminal", seconds: 12, demo: "quick-terminal" },
      { label: "Review the checkout fix", slug: "review-the-checkout-fix", seconds: 5, shot: "split", alt: "A checkout conversation beside five passing tests in a terminal" },
    ],
  },
  {
    label: "Agents",
    slug: "agents",
    title: "Run a team of agents",
    summary: "Preview Sortie, Guild Hall and UNIX 3D in the development build. Split the work or let a judge compare two answers. Each author keeps a distinct pixel portrait on the Workspace Board.",
    guide: "hexu-ui.md#workspace-board",
    steps: [
      { label: "Agent Graph", slug: "agent-graph", seconds: 18, demo: "graph" },
      { label: "Agent Arena", slug: "agent-arena", seconds: 16, demo: "arena" },
      { label: "Hive", slug: "hive", seconds: 19.5, demo: "spydr" },
      { label: "Workspace Board", slug: "workspace-board", seconds: 10.5, demo: "board" },
      { label: "Stroll", slug: "stroll", seconds: 7, demo: "stroll" },
    ],
  },
  {
    label: "MicroVM Isolation",
    slug: "microvm-isolation",
    title: "Run an agent in a workspace VM",
    summary: "Opt in under Settings → Experimental. On Linux, macOS and Windows, smolvm can keep a workspace VM running between prompts. Set network and file access, CPU, memory and disk limits. Compatible machines can suspend and resume with RAM intact.",
    guide: "agent-microvms.md#keep-a-smolvm-machine",
    steps: [
      { label: "Configure, suspend and resume", slug: "configure-suspend-and-resume", seconds: 18, demo: "microvm" },
    ],
  },
  {
    label: "Workspaces",
    slug: "workspaces",
    title: "Manage workspaces",
    summary: "Choose tool categories in Sidebar settings and check live host status. Start a fresh agent on a schedule or send a heartbeat to an existing agent. Review quiet workspaces in Sweep after a week.",
    guide: "hexu-ui.md#schedules",
    steps: [
      { label: "Sidebar tools and categories", slug: "sidebar-tools", seconds: 10, demo: "sidebar" },
      { label: "Live host status", slug: "host-picker", seconds: 9, demo: "hosts" },
      { label: "Schedules and heartbeats", slug: "schedules-and-heartbeats", seconds: 9, demo: "schedules" },
      { label: "Sweep idle workspaces", slug: "sweep-idle-workspaces", seconds: 8, demo: "sweep" },
    ],
  },
  {
    label: "Subscriptions",
    slug: "subscriptions",
    title: "Choose an account with room to work",
    summary: "Compare five-hour and weekly limits across accounts. See which account gets the next agent and when each quota resets.",
    guide: "hexu-ui.md#subscriptions",
    steps: [
      { label: "Dark", slug: "subscriptions-dark", seconds: 5, theme: "dark", shot: "subscriptions", alt: "Accounts with usage bars and quota reset times" },
      { label: "Light", slug: "subscriptions-light", seconds: 5, theme: "light", shot: "subscriptions-light", alt: "Account limits and reset times in the light theme" },
    ],
  },
  {
    label: "Themes",
    slug: "themes",
    title: "Make it look like yours",
    summary: "Watch the same conversation change themes. Enter Zen Mode to hide the panels and turn the window to paper. Pick a theme below for its launch command.",
    guide: "hexu-ui.md#appearance-and-motion",
    steps: [
      { label: "Watch the themes switch", slug: "watch-the-themes-switch", seconds: 13, demo: "themes" },
      { label: "Zen Mode", slug: "zen-mode", seconds: 6, demo: "zen" },
      { label: "Mac OS 9 Platinum", slug: "mac-os-9-platinum", seconds: 4, theme: "macos9", shot: "macos9", alt: "Mac OS 9 Platinum with raised controls and a striped title bar" },
      { label: "Windows Vista Aero", slug: "windows-vista-aero", seconds: 4, theme: "vista-aero", shot: "vista-aero", alt: "Sapphire glass panels over teal aurora ribbons" },
      { label: "macOS Liquid Glass", slug: "macos-liquid-glass", seconds: 4, theme: "liquid-glass", shot: "liquid-glass", alt: "A light frosted workspace with translucent capsule controls" },
      { label: "Windows XP Luna", slug: "windows-xp-luna", seconds: 4, theme: "winxp", shot: "winxp", alt: "hexu in Windows XP Luna with a blue title bar and green controls" },
      { label: "Windows 2000", slug: "windows-2000", seconds: 4, theme: "win2k", shot: "windows-2000", alt: "Square gray panels with beveled buttons and a blue title bar" },
      { label: "Light", slug: "light", seconds: 3, theme: "light", shot: "hero-light", alt: "Agent and diff in the light theme" },
      { label: "Dark", slug: "dark", seconds: 3, theme: "dark", shot: "hero-dark", alt: "Agent and diff in the dark theme" },
    ],
  },
  {
    label: "Terminals",
    slug: "terminals",
    title: "Work on a remote machine",
    summary: "Watch two tunnels reconnect in the Processes tab. Check the exit code on the terminal tab. Use hexu ssh with a ~/.ssh/config alias and resume after a network change. Watch a file drop that uploads the file and inserts its quoted path. Clipboard sync is opt-in.",
    guide: "hexu-ui.md#terminals-and-browser-tabs",
    steps: [
      { label: "Port forwarding and exit codes", slug: "port-forwarding-and-exit-codes", seconds: 7.5, demo: "ports" },
      { label: "Drop a file into a remote shell", slug: "file-drop-and-clipboard-sync", seconds: 8.5, demo: "upload" },
      { label: "Resume after a lost connection", slug: "ssh-and-resume", seconds: 8, demo: "roam" },
    ],
  },
  {
    label: "Resources",
    slug: "resources",
    title: "Keep your computer responsive",
    summary: "Find the backend in the starred row. On Linux, follow memory pressure, filter the Auto-optimize log and restore priority. Inspect cgroup limits and database storage.",
    guide: "hexu-ui.md#resources-and-cleanup",
    steps: [
      { label: "Pressure and scheduling decisions", slug: "inspect-resource-use", seconds: 14, demo: "resources" },
      { label: "Daemon limits", slug: "daemon-limits", seconds: 5, shot: "daemon-limits", gallery: true, alt: "CPU and memory caps in Local daemon settings" },
      { label: "Workspace limits", slug: "workspace-limits", seconds: 5, shot: "workspace-limits", gallery: true, alt: "A Linux control group limits memory, CPU, swap and tasks per workspace" },
      { label: "Database details", slug: "database-details", seconds: 5, shot: "database", gallery: true, alt: "Database sizes, reclaimable space and maintenance controls in Resources" },
    ],
  },
  {
    label: "Triage",
    slug: "bug-triage",
    title: "Turn a crash into a fix",
    summary: "Start with a crash log or file a bug with screenshots. An agent investigates in a separate checkout. hexu redacts reports before publishing.",
    guide: "hexu-ui.md#bug-reports",
    steps: [
      { label: "From crash log to draft PR", slug: "from-crash-log-to-draft-pr", seconds: 20, demo: "triage" },
      { label: "Crash log", slug: "crash-log", seconds: 4, shot: "triage-crash", gallery: true, alt: "A crash log with the option to investigate an arithmetic overflow" },
      { label: "Reproduce and diagnose", slug: "reproduce-and-diagnose", seconds: 5, shot: "triage-cause", gallery: true, alt: "A draft issue with steps to reproduce the crash and one path removed" },
      { label: "Request a fix", slug: "request-a-fix", seconds: 4, shot: "triage-fix", gallery: true, alt: "The open issue and the prompt to write a fix in a separate checkout" },
      { label: "Review the draft PR", slug: "review-the-draft-pr", seconds: 5, shot: "triage-pr", gallery: true, alt: "The proposed change to keep a tab open, ready for review before opening a pull request" },
    ],
  },
  {
    label: "Speed",
    slug: "native-speed",
    title: "Choose your frame rate",
    summary: "Hover over layout time for the whole frame. Click the counter to choose an animation cap, VSync and Motion. Then watch hexu reload hand over a live terminal.",
    guide: "performance-hexu-ui.md#full-stack-comparison-electron-ui-vs-hexu-ui-sortie-vm",
    steps: [
      { label: "Set a 360 FPS cap", slug: "frame-timing", seconds: 10, demo: "frame-timing" },
      { label: "Daemon handover", slug: "daemon-handover", seconds: 7, demo: "reload" },
      { label: "File explorer", slug: "file-explorer", seconds: 7, demo: "explorer" },
      { label: "Tasks", slug: "tasks", seconds: 4, shot: "tasks", gallery: true, alt: "Tasks grouped by status from waiting to done" },
      { label: "Linux benchmarks", slug: "linux-benchmarks", seconds: 7, chart: true },
    ],
  },
];
