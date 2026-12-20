export const snapshot = "repo-arcade-gnm-90ba15b"
export const region = "us"
export const directory = "/home/daytona/arcade"
export const port = 8000
export const idleMinutes = 3
export const ttlMinutes = 30
export const projects = {
  gnm: {snapshot, port, check:"/mesh", command:"bash /home/daytona/arcade/start.sh"},
  voicestudio: {
    snapshot:"repo-arcade-voice-941939f", port:3900, check:"/health",
    command:"cd /app && python3 backend/docker_entrypoint.py --host 0.0.0.0 --port 3900"
  },
  immich: {snapshot:"repo-arcade-immich-5442733",port:2284,check:"/api/server/ping",native:true,path:"/__arcade",
    command:"runuser -u node -- node /tmp/frame.cjs & bash /opt/arcade-start.sh"},
  twenty: {snapshot:"repo-arcade-twenty-2dd25c5",port:3000,check:"/healthz",native:true,command:"bash /opt/arcade-start.sh"}
}
export const trialConfig = {
  snapshot, target: region, public: false, ephemeral: true,
  autoStopInterval: idleMinutes, autoPauseInterval: 0, ttlMinutes,
  networkBlockAll: true, labels: { app: "repo-arcade", role: "trial" }
}
