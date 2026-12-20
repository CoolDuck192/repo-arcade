import {randomBytes} from "node:crypto"
import {Image} from "@daytonaio/sdk"
import {fileURLToPath} from "node:url"
import {existsSync} from "node:fs"
import {setTimeout as sleep} from "node:timers/promises"
import commands from "../deploy/catalog/entrypoints.json" with {type:"json"}
import {profiles,plan} from "../deploy/catalog/plan.mjs"
import dependencies from "../deploy/catalog/services.json" with {type:"json"}

const ports={pydio:8033,freescout:8080,flarum:8000,fcaptcha:3000,leantime:8080,"my-idlers":8000,poznote:80,opengym:8080,mailflow:80,chevereto:8080,churchcrm:8080,roundcube:8000,"tt-rss":8080}
const localDatabase=new Set(["sure","docmost","fider"])
const proxied=new Set(["fider","mautic","lychee","my-idlers","monica","chevereto","grocy","wallabag","snipe-it","pdfding","pydio","flarum","churchcrm","joplin","fcaptcha","shlink","wealthfolio","moodle","baserow","tt-rss","freescout"])
const paths={pocketbase:"/_/",gokapi:"/setup",wordpress:"/wp-admin/install.php",poznote:"/login.php",churchcrm:"/setup/"}
const secret=(n=32)=>randomBytes(n).toString("hex")
export function definition(id){
  const profile=profiles.find(p=>p.id===id)
  if(!profile) throw Error("Unknown profile")
  if(id==="readeck")return {native:true,dynamic:true,port:8000,namedImage:"repo-arcade-readeck-247d8f8",path:"/",profile}
  const port=id==="notifuse"?8080:ports[id]||profile.port
  if(proxied.has(id))return {native:true,dynamic:true,port:14888,localPort:port,path:paths[id]||"/",profile}
  return {native:true,dynamic:true,port,path:paths[id]||"/",profile}
}
export function isolation(vm,domains){
  const restricted=domains
    ? !vm.networkBlockAll && !vm.networkAllowList && vm.domainAllowList?.split(",").sort().join(",")===domains
    : vm.networkBlockAll
  if(vm.public||vm.autoDeleteInterval!==0||!vm.autoDestroyAt||!restricted)
    throw Error("Trial isolation unavailable")
}
function parameters(s,origin,names){
  const base=plan(s.project)
  const values={DATABASE_PASSWORD:secret(),APP_SECRET:secret(),APP_KEY:"base64:"+randomBytes(32).toString("base64"),
    ENCRYPTION_KEY:secret(),SEARCH_KEY:secret(),ADMIN_PASSWORD:"Ra8-"+secret(10)}
  const env={}
  for(const [service,options] of Object.entries(base.services)){
    env[service]={}
    for(const [key,v] of Object.entries(options.environment||{})){
      const raw=v.replace(/\$\{ARCADE_([A-Z_]+):\?[^}]+\}/g,(_,k)=>{
        if(!values[k])throw Error("Unknown env")
        return values[k]
      }).replaceAll("http://127.0.0.1:14325",origin)
      env[service][key]=resolvePeers(raw,names)
    }
  }
  const admin=values.ADMIN_PASSWORD
  const overrides={
    "code-server":{PASSWORD:admin},
    forgejo:{HOME:"/data",USER:"git",GITEA_WORK_DIR:"/data",GITEA_CUSTOM:"/data/custom"},
    readeck:{READECK_SERVER_HOST:"0.0.0.0",READECK_SERVER_PORT:"8000"},
    moodle:{SITE_URL:origin,DB_HOST:names.db,DB_PASS:values.DATABASE_PASSWORD,SITE_ADMIN:admin},
    flatnotes:{FLATNOTES_USERNAME:"visitor"},
    homarr:{SECRET_ENCRYPTION_KEY:secret()},
    docmost:{REDIS_URL:"redis://"+names.redis+":6379/0"},
    shlink:{DEFAULT_DOMAIN:new URL(origin).hostname,IS_HTTPS_ENABLED:"true",INITIAL_API_KEY:admin,GEOLITE_LICENSE_KEY:"",DB_DRIVER:"sqlite"},
    freescout:{DB_TYPE:"mysql",ADMIN_EMAIL:"visitor@example.com",ADMIN_PASS:admin,DB_CONNECTION:"mysql",DB_DATABASE:"arcade",DB_PASSWORD:values.DATABASE_PASSWORD,DB_USERNAME:"arcade"},
    joplin:{APP_BASE_URL:origin,DB_CLIENT:"pg",POSTGRES_SSL:"false",APP_PORT:"22300",MAILER_ENABLED:"0",MAX_TIME_DRIFT:"0"},
    tymeslot:{PHX_HOST:new URL(origin).hostname,PORT:"4000",DATA_ENCRYPTION_KEY:randomBytes(48).toString("base64")},
    "my-idlers":{APP_ENV:"production",ASSET_URL:origin,AUTO_MIGRATE:"true"},
    "snipe-it":{APP_TRUSTED_PROXIES:"*",APP_FORCE_TLS:"true",APP_ALLOW_INSECURE_HOSTS:"false"},
    "wiki-js":{DB_PORT:"5432",DB_SSL:"false"},
    fcaptcha:{FCAPTCHA_SECRET:secret()},
    wealthfolio:{WF_SECRET_KEY:randomBytes(32).toString("base64"),WF_AUTH_REQUIRED:"false"},
    baserow:{BASEROW_CADDY_ADDRESSES:":80",DISABLE_VOLUME_CHECK:"yes",SYNC_TEMPLATES_ON_STARTUP:"false",BASEROW_TRIGGER_SYNC_TEMPLATES_AFTER_MIGRATION:"false"},
    easyappointments:{BASE_URL:origin,DB_HOST:names.db,DB_USERNAME:"arcade",DB_NAME:"arcade",DB_PASSWORD:values.DATABASE_PASSWORD},
    rallly:{SUPPORT_EMAIL:"support@example.com",NOREPLY_EMAIL:"noreply@example.com",AUTH_SECRET:secret(),NEXTAUTH_URL:origin},
    slink:{ORIGIN:origin},
    "tt-rss":{ADMIN_USER_PASS:admin,TTRSS_NO_STARTUP_PLUGIN_UPDATES:"true"},
    vaultwarden:{I_REALLY_WANT_VOLATILE_STORAGE:"true"},
    wallabag:{SYMFONY__ENV__DOMAIN_NAME:origin,SYMFONY__ENV__FOSUSER_REGISTRATION:"true"},
    pdfding:{HOST_NAME:new URL(origin).hostname,CSRF_COOKIE_SECURE:"TRUE",SESSION_COOKIE_SECURE:"TRUE"},
    mailflow:{TLS_MODE:"off",BACKEND_HOST:names.backend},
    "paperless-ngx":{PAPERLESS_ADMIN_USER:"visitor",PAPERLESS_ADMIN_PASSWORD:admin,PAPERLESS_ADMIN_MAIL:"visitor@example.com"},
    directus:{ADMIN_EMAIL:"visitor@example.com"},
    notifuse:{DB_SSLMODE:"disable",DB_SSL_MODE:"disable"},
    pydio:{CELLS_SITE_BIND:"127.0.0.1:8080",CELLS_SITE_NO_TLS:"1",NO_PROXY:"localhost,127.0.0.1,0.0.0.0,::1",no_proxy:"localhost,127.0.0.1,0.0.0.0,::1"},
    "firefly-iii":{APP_ENV:"production",TRUSTED_PROXIES:"**",SITE_OWNER:"visitor@example.com"},
    journiv:{DOMAIN_SCHEME:"https",DOMAIN_NAME:new URL(origin).hostname},
    hedgedoc:{CMD_DOMAIN:new URL(origin).hostname,CMD_PROTOCOL_USESSL:"true",CMD_URL_ADDPORT:"false"},
    storyteller:{STORYTELLER_DATA_DIR:"/tmp/storyteller",STORYTELLER_SECRET_KEY:secret(),AUTH_SECRET:secret(),STORYTELLER_AUTH_SECRET:secret()},
    kan:{NEXT_PUBLIC_ALLOW_CREDENTIALS:"true",NEXT_PUBLIC_ENABLE_CREDENTIALS:"true"},
    homebox:{HBOX_AUTH_API_KEY_PEPPER:secret()},
    wordpress:{WORDPRESS_CONFIG_EXTRA:"$_SERVER["+q+"HTTPS"+q+"] = "+q+"on"+q+";"},
    activepieces:{AP_ENCRYPTION_KEY:secret(16),AP_JWT_SECRET:secret(),AP_EDITION:"ce"},
    nocodb:{NC_AUTH_JWT_SECRET:secret(),NC_DISABLE_TELE:true},
    "pocket-id":{ENCRYPTION_KEY:secret(),APP_URL:origin},
    opentodo:{OPENTODO_SETUP_TOKEN:admin},
    n8n:{N8N_HOST:new URL(origin).hostname,N8N_PROTOCOL:"https",N8N_EDITOR_BASE_URL:origin,WEBHOOK_URL:origin+"/",N8N_VERSION_NOTIFICATIONS_ENABLED:"false"},
    serpbear:{USER:"visitor",PASSWORD:admin,SECRET:secret(),APIKEY:secret(),NEXT_PUBLIC_APP_URL:origin},
    ntfy:{NTFY_BASE_URL:origin},
    keycloak:{KC_HOSTNAME:origin,KC_PROXY_HEADERS:"xforwarded",KC_HTTP_ENABLED:"true"},
    gonic:{GONIC_MUSIC_PATH:"/tmp/music",GONIC_PODCAST_PATH:"/tmp/podcasts",GONIC_CACHE_PATH:"/tmp/cache",GONIC_PLAYLISTS_PATH:"/tmp/playlists"},
    microbin:{MICROBIN_PUBLIC_PATH:origin+"/"},
    "uptime-kuma":{UPTIME_KUMA_DISABLE_FRAME_SAMEORIGIN:"false"},
    trek:{NEXTAUTH_URL:origin,NEXTAUTH_SECRET:secret(),AUTH_SECRET:secret()},
    navidrome:{ND_MUSICFOLDER:"/music",ND_ENABLEEXTERNALSERVICES:"false"},
    opengym:{NGINX_PORT:"8080",BACKEND:names.api||"api"},
    gotify:{GOTIFY_DEFAULTUSER_NAME:"visitor"},
    privatebin:{PHP_UPLOAD_MAX_FILESIZE:"2M"},
    "open-webui":{ENABLE_VERSION_UPDATE_CHECK:"false",HF_HUB_OFFLINE:"1",ENABLE_OLLAMA_API:"false",ENABLE_OPENAI_API:"false"},
    nextcloud:{NEXTCLOUD_TRUSTED_DOMAINS:new URL(origin).hostname,OVERWRITEPROTOCOL:"https"},
    photoprism:{PHOTOPRISM_DISABLE_TENSORFLOW:"true",PHOTOPRISM_DISABLE_FACES:"true"},
    miniflux:{BASE_URL:origin,DISABLE_MINIFLUX_UPDATE_CHECK:"1",DATABASE_URL:env.app.DATABASE_URL+"?sslmode=disable"}
  }
  Object.assign(env.app,overrides[s.project])
  const users={gotify:"visitor",flatnotes:"visitor",linkding:"visitor",miniflux:"visitor",keycloak:"visitor",photoprism:"admin",directus:"demo@example.invalid",haven:"visitor@example.invalid",serpbear:"visitor",fusion:"","code-server":"",opentodo:""}
  if(Object.hasOwn(users,s.project))s.login={user:users[s.project],password:admin}
  if(s.project==="pocketbase")s.login={user:"visitor@example.invalid",password:admin}
  if(s.project==="directus")s.login={user:env.app.ADMIN_EMAIL,password:admin}
  if(s.project==="paperless-ngx")s.login={user:"visitor",password:admin}
  if(s.project==="tt-rss")s.login={user:"admin",password:admin}
  if(s.project==="shlink")s.login={user:origin,password:admin}
  if(s.project==="freescout")s.login={user:"visitor@example.com",password:admin}
  if(s.project==="moodle")s.login={user:"admin",password:admin}
  if(["churchcrm","suitecrm","matomo","mautic","pydio"].includes(s.project)){
    s.login={user:"arcade",password:values.DATABASE_PASSWORD,database:"arcade",host:names.db}
  }
  return {base,env,names,values}
}

const q=String.fromCharCode(39)
export function resolvePeers(value,names){
  return value.replace(/(^|\/\/|@)(db|redis|search|mail|api|browser)(?=:\d|$|\/[^/])/g,
    (_,prefix,name)=>prefix+(names[name]||name))
}
const quote=value=>q+value.replaceAll(q,q+"\\"+q+q)+q
const prelude={gonic:"mkdir -p /tmp/music /tmp/podcasts /tmp/cache /tmp/playlists; ",navidrome:"mkdir -p /music /data; "}
function processLine(key,command){
  const args=commands[key]
  if(!args?.length)throw Error("Missing command")
  if(key==="listmonk")return "./listmonk --install --idempotent --yes && ./listmonk"
  if(key==="forgejo")return "su-exec git /bin/forgejo web"
  if(key==="readeck")return "su-exec git /bin/readeck serve -config config.toml"
  if(key==="vikunja")return "mkdir -p /db /app/vikunja/files && /app/vikunja/vikunja"
  if(key==="moodle")return "php admin/cli/install.php --non-interactive --agree-license --wwwroot=$SITE_URL --dataroot=/var/www/moodledata --dbtype=mariadb --dbhost=$DB_HOST --dbname=arcade --dbuser=arcade --dbpass=$DB_PASS --fullname=Arcade --shortname=Arcade --adminuser=admin --adminpass=$SITE_ADMIN --adminemail=visitor@example.com && sed -i "+quote("/require_once/i $CFG->sslproxy = true;")+" config.php && chown www-data:www-data config.php && chmod 0640 config.php && apache2-foreground"
  if(key==="baserow")return "cd / && /baserow.sh start"
  if(key==="tt-rss")return "sh -c "+quote("$SCRIPT_ROOT/startup.sh")+" & sleep 10; cd /var/www/html/tt-rss && su -s /bin/sh app -c "+quote("php -S 0.0.0.0:8080")
  if(key==="slink")return "/usr/local/bin/entrypoint; redis-server --daemonize yes; frankenphp run --config /etc/caddy/Caddyfile & node /services/client/svelte-kit/server.js"
  if(key==="privatebin")return "find /etc/php* /etc/nginx -type f -name \"*.conf\" -exec sed -i -e s:/dev/stderr:/tmp/php.log:g -e s:/dev/stdout:/tmp/out.log:g {} +; mkdir -p /var/lib/nginx/logs; chown -R nobody /var/lib/nginx /run /var/log/nginx; su -s /bin/sh nobody -c /etc/init.d/rc.local"
  if(key==="photoprism")return "/scripts/cmd.sh /opt/photoprism/bin/photoprism start"
  if(key==="karakeep")return "(cd /db_migrations && node index.js) && cd /app/apps/web && node server.js"
  if(key==="calibre-web")return "mkdir -p /config; bash /etc/s6-overlay/s6-rc.d/init-calibre-web-config/run; cd /app/calibre-web && CALIBRE_DBPATH=/config python3 cps.py"
  if(["grocy","bookstack"].includes(key))return "for service in folders keygen samples nginx php "+key+"-config permissions; do bash /etc/s6-overlay/s6-rc.d/init-$service/run; done; /usr/sbin/php-fpm85 -F & /usr/sbin/nginx -e stderr"
  if(key==="firefly-iii")return "docker-php-serversideup-entrypoint sh -c "+quote("php artisan migrate --force && php artisan db:seed --force && php artisan serve --host=0.0.0.0 --port=8080")
  if(key==="paperless-ngx")return "python3 manage.py migrate --noinput && DJANGO_SUPERUSER_PASSWORD=$PAPERLESS_ADMIN_PASSWORD python3 manage.py createsuperuser --noinput --username visitor --email visitor@example.com && python3 manage.py runserver 0.0.0.0:8000 --noreload"
  if(key==="flarum")return "for s in fix-logs fix-uidgid fix-perms config; do bash /etc/s6-overlay/scripts/$s; done; mkdir -p /var/run/php-fpm; chown -R flarum:flarum /var/run/php-fpm; gosu flarum:flarum php-fpm85 -F & gosu flarum:flarum nginx -g "+quote("daemon off;")
  if(key==="freescout")return "mkdir -p /data; chown -R freescout /data; chown freescout /tmp/arcade.log; su -s /bin/sh freescout -c /entrypoint.sh"
  if(key==="homarr")return "sh run.sh"
  if(key==="thelounge")return "mkdir -p /tmp/lounge; THELOUNGE_HOME=/tmp/lounge /usr/local/bin/thelounge start"
  return (prelude[key]||"")+[...args,...(command||[])].map(quote).join(" ")
}
export async function execute(vm,key,env,command){
  const start="( "+processLine(key,command)+" ) > /tmp/arcade.log 2>&1 < /dev/null &"
  const opts=Object.fromEntries(Object.entries(env||{}).map(([k,v])=>[k,String(v)]))
  const response=await vm.process.executeCommand(start,undefined,opts,20)
  if(response.exitCode!==0)throw Error("Startup command failed")
}
export function imageRequest(def){
  const p=def.profile
  if(def.namedImage)return {snapshot:def.namedImage}
  const extras=companions(p)
  const resources={...p.resources}
  resources.cpu=Math.max(1,resources.cpu-extras.length)
  resources.memory=Math.max(2,resources.memory-extras.reduce((sum,c)=>sum+(c.type==="mongo"?2:1),0))
  const file=fileURLToPath(new URL("../deploy/catalog/"+(p.id==="pocketbase"?"":"containers/")+p.id+".Dockerfile",import.meta.url))
  const image=existsSync(file)?Image.fromDockerfile(file,{strictContext:true}):p.image
  if(!image)throw Error("Build missing")
  return {image,resources}
}
export function companions(p){
  if(localDatabase.has(p.id))return []
  const children=[]
  for(const [key,value] of Object.entries(plan(p.id).services)){
    if(key==="app") continue
    const type=Object.keys(dependencies).find(k=>dependencies[k]===value.image)
    if(!type)throw Error("Missing companion image")
    if(type==="frontend"||type==="browser"||type==="tt-rss")continue
    children.push({key,type,snapshot:"repo-arcade-"+type+"-"+value.image.split("sha256:")[1].slice(0,7)})
  }
  return children
}
// Some distributions require the database on loopback. Each cluster exists for a single visit.
async function startDatabase(s,password){
  const sql="CREATE ROLE arcade LOGIN CREATEDB PASSWORD "+q+password+q
  const setup=["set -e","pg_ctlcluster $(pg_lsclusters -h | head -1 | cut -d "+quote(" ")+" -f1) main start",
    "runuser -u postgres -- psql -v ON_ERROR_STOP=1 -c "+quote(sql),
    "runuser -u postgres -- createdb -O arcade arcade",
    s.project==="fider"?"MP_WEBROOT=/mail/ /usr/local/bin/mailpit > /tmp/mail.log 2>&1 < /dev/null &":
      "redis-server --daemonize yes --bind 127.0.0.1 --dir /tmp"].join("\n")
  const response=await s.machine.process.executeCommand(setup,undefined,{},65)
  if(response.exitCode!==0)throw Error("Private database setup failed")
}
async function interfaces(vm){
  const r=await vm.process.executeCommand("hostname -i 2>/dev/null || cat /proc/net/fib_trie",undefined,{},12)
  const lines=r.result.split("\n")
  const raw=r.result.includes("LOCAL")?lines.filter((_,i)=>lines[i+1]?.includes("host LOCAL")).join(" "):r.result
  const ips=raw.match(/\b(?:10|172|192)\.(?:\d{1,3}\.){2}\d{1,3}\b/g)||[]
  return [...new Set(ips)]
}
async function startChild(s,child,env) {
  const {vm,type}=child
  const replica=type==="mongo"&&s.project==="rocket-chat"
  const command=type==="redis"?["--bind","0.0.0.0","--protected-mode","no"]:replica?["--replSet","rs0","--bind_ip_all"]:
    type==="mysql"&&s.project==="moodle"?["--character-set-server=utf8mb4","--collation-server=utf8mb4_unicode_ci"]:[]
  await execute(vm,"side-"+type,env,command)
  const check={pg:"pg_isready -h 127.0.0.1 -U arcade",mysql:"healthcheck.sh --connect --innodb_initialized",redis:"redis-cli ping",mongo:"mongosh --quiet --eval \"db.runCommand({ping:1})\""}[type==="pg17"?"pg":type]
  if(check&&!s.ending){
    const r=await vm.process.executeCommand("for i in $(seq 1 45); do "+check+" && exit 0; sleep 1; done; exit 1",undefined,{},85)
    if(r.exitCode!==0)throw Error(type+" not ready")
    if(replica){
      const init="rs.initiate({_id:\"rs0\",members:[{_id:0,host:\""+child.ip+":27017\"}]})"
      const result=await vm.process.executeCommand("mongosh --quiet --eval "+quote(init),undefined,{},30)
      if(result.exitCode!==0)throw Error("Replica setup failed")
    }
  }
}
async function allowPeers(vm,ips){
  const allow=ips.map(ip=>ip+"/32")
  await vm.updateNetworkSettings({networkAllowList:allow.join(",")})
  await vm.refreshData()
  const applied=(vm.networkAllowList||"").split(",")
  if(vm.networkBlockAll||applied.length!==allow.length||applied.some(cidr=>!allow.includes(cidr)))throw Error("Peer isolation unavailable")
}
export async function launchImage(client,s,def,opts) {
  const origin=new URL(s.preview.url).origin
  const sides=companions(def.profile)
  const names={}
  s.children??=[]
  if(sides.length){
    const before=await interfaces(s.machine)
    for(const child of sides){
      if(s.ending)return
      const name=s.name+"-"+child.key
      s.childNames??=[]
      s.childNames.push(name)
      const vm=child.vm=await client.create({...opts,name,linkedSandbox:s.machine.id,snapshot:child.snapshot},{timeout:160})
      s.children.push(vm)
      isolation(vm)
      const link=(await interfaces(s.machine)).find(ip=>!before.includes(ip))
      const peers=(await interfaces(vm)).filter(ip=>link&&ip.slice(0,ip.lastIndexOf("."))===link.slice(0,link.lastIndexOf(".")))
      if(!link||peers.length!==1)throw Error("Private link unavailable")
      names[child.key]=child.ip=peers[0]
    }
    await allowPeers(s.machine,Object.values(names))
  }
  if(localDatabase.has(s.project))Object.assign(names,{db:"127.0.0.1",redis:"127.0.0.1",mail:"127.0.0.1"})
  const {base,env,values}=parameters(s,origin,names)
  if(localDatabase.has(s.project)&&!s.ending)await startDatabase(s,values.DATABASE_PASSWORD)
  if(s.ending)return
  await Promise.all(sides.filter(c=>!["migrate","backend"].includes(c.key)).map(child=>startChild(s,child,env[child.key])))
  for(const child of sides.filter(c=>["migrate","backend"].includes(c.key))){
    if(s.ending)return
    await allowPeers(child.vm,[names.db])
    await startChild(s,child,env[child.key])
  }
  if(!s.ending&&s.project==="pocketbase"){
    const admin=await s.machine.process.executeCommand("/app/pocketbase superuser upsert visitor@example.invalid "+quote(s.login.password),undefined,{},20)
    if(admin.exitCode!==0)throw Error("Could not create temporary user")
  }
  if(!s.ending) await execute(s.machine,s.project,env.app,base.services.app.command)
  // The provider sends Host: localhost to the container. Keep session redirects on the signed HTTPS host.
  if(!s.ending&&def.localPort){
    const host=new URL(origin).hostname
    if(!/^[a-z0-9.-]+$/.test(host))throw Error("Unexpected host")
    const routes=[]
    if(s.project==="fcaptcha"){
      const html="<!doctype html><title>FCaptcha</title><style>body{margin:10vh auto;max-width:520px;background:#12121c;color:white;font:18px monospace}button{padding:12px;font:inherit}output{display:block;margin:20px 0;color:#69f6ad}</style><h1>FCaptcha</h1><p>Complete the verification widget using this private server.</p><form><div data-fcaptcha=arcade data-endpoint="+origin+"></div><button>Check response</button></form><output></output><script src=/fcaptcha.js></script><script>document.forms[0].onsubmit=e=>{e.preventDefault();document.querySelector(\"output\").textContent=Array.from(new FormData(e.target).values()).some(Boolean)?\"Received a verification response.\":\"Complete the challenge first.\"}</script>"
      routes.push("handle / {","header Content-Type text/html","respond `"+html+"` 200","}")
    }
    if(s.project==="fider")routes.push("handle /mail/* {","reverse_proxy 127.0.0.1:8025","}")
    if(s.project==="shlink"){
      routes.push("@web not path /rest/*","handle @web {","root * /srv/arcade","try_files {path} /index.html","file_server","}")
    }
    const config=["{","admin off","auto_https off","}",":14888 {",...routes,"handle {",
      "reverse_proxy 127.0.0.1:"+def.localPort+" {",
      "header_up Host "+host,"header_up X-Forwarded-Host "+host,
      "header_up X-Forwarded-Proto https",
      "header_down Location ^http://"+host+"(/.*)$ https://"+host+"$1","}","}","}"].join("\n")
    await s.machine.fs.uploadFile(Buffer.from(config),"/tmp/Caddyfile")
    const r=await s.machine.process.executeCommand("XDG_CONFIG_HOME=/tmp XDG_DATA_HOME=/tmp /usr/local/bin/arcade-caddy run --config /tmp/Caddyfile > /tmp/gate.log 2>&1 < /dev/null &",undefined,{},10)
    if(r.exitCode!==0)throw Error("Proxy start failed")
  }
}
export async function probeImage(s,def,seconds=75){
  const checks={baserow:"/api/_health/",metabase:"/api/health",n8n:"/healthz/readiness"}
  const address=new URL(checks[s.project]||def.path||"/",s.preview.url)
  const deadline=Date.now()+seconds*1000
  while(!s.ending&&Date.now()<deadline){
    try{
      const response=await fetch(address,{headers:{"X-Daytona-Skip-Preview-Warning":"true"},
        signal:AbortSignal.any([s.abort.signal,AbortSignal.timeout(6000)]),redirect:"manual"})
      const status=response.status
      s.status=status
      await response.body?.cancel()
      if(response.headers.has("location")&&new URL(response.headers.get("location"),address).origin!==address.origin)return false
      if(status>=200&&status<400) return true
    }catch{}
    await sleep(1700)
  }
  return false
}
