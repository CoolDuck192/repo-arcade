export const snapshot = "repo-arcade-gnm-90ba15b"
export const region = "us"
export const directory = "/home/daytona/arcade"
export const port = 8000
export const idleMinutes = 3
export const ttlMinutes = 30
export const trialConfig = {
  snapshot, target: region, public: false, ephemeral: true,
  autoStopInterval: idleMinutes, autoPauseInterval: 0, ttlMinutes,
  networkBlockAll: true, labels: { app: "repo-arcade", project: "gnm", role: "trial" }
}
