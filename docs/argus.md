# Argus on Windows

Open [the invite-only launcher](https://repo-arcade-play.onrender.com/try/argus) on a desktop browser. Enter an invite, select **Start session**, then choose **Skip** in Argus or complete the welcome steps. Startup took 48 to 66 seconds in two tests with the launcher running locally and Windows running in Daytona.

The side panel sends the nine Argus page shortcuts to Windows. Click the desktop to type, right-click, drag or scroll. Search for Argus in Processes, switch to Performance, then open History to examine a peak. History accumulates only during the trial. Use Show / hide to toggle the window. Full screen enlarges the Windows view. Press Escape to return to the browser.

This is a temporary Windows desktop with an administrator account inside the VM. Only share invites with trusted visitors. Use fictional data. Ending Windows processes can interrupt the viewer. Choose **End session** to remove the entire machine. Leaving the launcher also requests deletion. The usual three-minute absence timeout and 30-minute maximum apply. The launcher allows one trial at a time across all projects.

## What runs

- The [official portable x64 v0.9.1](https://github.com/Ray-lea/Argus/releases/tag/v0.9.1) runs unmodified. The catalog links to [the tagged source commit](https://github.com/Ray-lea/Argus/tree/6344fdefdf31cf0af6459530de81d8d256bf0b7c) and the [upstream repository](https://github.com/Ray-lea/Argus). The project uses [AGPL-3.0-or-later](https://github.com/Ray-lea/Argus/blob/v0.9.1/LICENSE).
- The launcher downloads the binary into a temporary directory, checks its size and SHA-256 before upload, and removes its local copy. An interactive Windows task opens it on the disposable console. No Windows installer, additional privileged service or kernel sensor driver is installed by the launcher.
- A private [Daytona Windows VM](https://www.daytona.io/docs/en/windows-sandboxes/) runs with outbound networking blocked. Its readings describe virtual hardware. Physical GPU and temperature readings, online integrations and in-app updates are unavailable. AI clients on a visitor’s own computer cannot connect to this VM.
- The launcher uses the [Computer Use API](https://www.daytona.io/docs/en/computer-use/) for compressed screen frames and input. Each request requires the launcher origin, matching session ID and HTTP-only cookie. The browser receives no provider credentials or VM URL. A hidden tab stops requesting frames.

## Operation

Windows access is required on the same Daytona account as the launcher. Use the existing [invite and release check configuration](gnm-pilot.md#optional-release-check). A full 30-minute run with two vCPUs, 8 GiB of RAM, 50 GiB of disk and the Windows license costs approximately $0.20 at [listed Daytona rates](https://www.daytona.io/pricing) in December 2026. The launcher also sends a 60 MB executable and desktop frames over [Render outbound bandwidth](https://render.com/docs/outbound-bandwidth). Actual usage depends on session duration and interaction.

To upgrade, check the upstream asset digest and size against the release. Update the release pin in `pilot/argus.mjs`, the corresponding Git commit and version in `src/data/projects.json`, and the guide link in `pilot/ui/index.html`. Run the launcher tests, verify navigation and search in an invited Windows trial, and confirm deletion before listing the release.
