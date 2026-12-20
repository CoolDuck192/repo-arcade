// Offline planning tool. Only approved IDs in pilot/config.mjs are eligible for a live trial.
import {fileURLToPath} from "node:url"
import profiles from "./apps.json" with {type:"json"}
import images from "./services.json" with {type:"json"}

export {profiles}
function placeholder(name){return "$"+"{ARCADE_"+name+":?Provide a disposable value}"}
const password=placeholder("DATABASE_PASSWORD"),secret=placeholder("APP_SECRET"),admin=placeholder("ADMIN_PASSWORD")
const url="http://127.0.0.1:14325"
const postgres="postgresql://arcade:"+password+"@db:5432/arcade"
const mongo="mongodb://db:27017/arcade"
const redis="redis://redis:6379"
const mysql={DB_HOST:"db",DB_PORT:"3306",DB_DATABASE:"arcade",DB_USERNAME:"arcade",DB_PASSWORD:password}
const standard={APP_URL:url,APP_KEY:placeholder("APP_KEY"),...mysql}
const db={DATABASE_URL:postgres}
const pg={POSTGRES_DB:"arcade",POSTGRES_USER:"arcade",POSTGRES_PASSWORD:password}
const settings={
  activepieces:{AP_DB_TYPE:"POSTGRES",AP_POSTGRES_URL:postgres,AP_REDIS_URL:redis,AP_FRONTEND_URL:url,AP_JWT_SECRET:secret,AP_ENCRYPTION_KEY:placeholder("ENCRYPTION_KEY")},
  baserow:{BASEROW_PUBLIC_URL:url},
  blinko:{...db,NEXTAUTH_URL:url,NEXTAUTH_SECRET:secret,NEXT_PUBLIC_BASE_URL:url},
  bookstack:{...standard,DB_CONNECTION:"mysql"},
  bugsink:{...db,SECRET_KEY:secret,BASE_URL:url},
  bytestash:{JWT_SECRET:secret,DISABLE_ACCOUNTS:"false"},
  checkmate:{DB_CONNECTION_STRING:mongo,CLIENT_HOST:url,JWT_SECRET:secret},
  chevereto:{CHEVERETO_DB_HOST:"db",CHEVERETO_DB_NAME:"arcade",CHEVERETO_DB_USER:"arcade",CHEVERETO_DB_PASS:password},
  "code-server":{PASSWORD:admin},
  commafeed:{QUARKUS_DATASOURCE_JDBC_URL:"jdbc:postgresql://db:5432/arcade",QUARKUS_DATASOURCE_USERNAME:"arcade",QUARKUS_DATASOURCE_PASSWORD:password},
  directus:{SECRET:secret,DB_CLIENT:"sqlite3",DB_FILENAME:"/directus/database/data.db",ADMIN_EMAIL:"demo@example.invalid",ADMIN_PASSWORD:admin},
  docmost:{...db,REDIS_URL:redis,APP_URL:url,APP_SECRET:secret},
  fider:{...db,BASE_URL:url,JWT_SECRET:secret,EMAIL_NOREPLY:"demo@example.invalid",EMAIL_SMTP_HOST:"mail",EMAIL_SMTP_PORT:"1025"},
  "firefly-iii":{...standard,DB_CONNECTION:"mysql"},
  flarum:{DB_HOST:"db",DB_NAME:"arcade",DB_USER:"arcade",DB_PASSWORD:password,FLARUM_BASE_URL:url},
  flatnotes:{FLATNOTES_AUTH_TYPE:"password",FLATNOTES_USERNAME:"visitor",FLATNOTES_PASSWORD:admin,FLATNOTES_SECRET_KEY:secret},
  freescout:{DB_HOST:"db",DB_NAME:"arcade",DB_USER:"arcade",DB_PASS:password,SITE_URL:url},
  fusion:{PASSWORD:admin},
  ghost:{url,database__client:"mysql",database__connection__host:"db",database__connection__user:"arcade",database__connection__database:"arcade",database__connection__password:password},
  glitchtip:{...db,REDIS_URL:redis,GLITCHTIP_DOMAIN:url,SECRET_KEY:secret},
  gotify:{GOTIFY_DEFAULTUSER_PASS:admin},
  grimmory:{DATABASE_URL:"jdbc:mariadb://db:3306/arcade",DATABASE_USERNAME:"arcade",DATABASE_PASSWORD:password},
  haven:{RAILS_ENV:"production",HAVEN_DB_HOST:"db",HAVEN_DB_NAME:"arcade",HAVEN_DB_ROLE:"arcade",HAVEN_DB_PASSWORD:password,HAVEN_USER_EMAIL:"visitor@example.invalid",HAVEN_USER_PASS:admin,SECRET_KEY_BASE:secret},
  hedgedoc:{CMD_DB_URL:postgres,CMD_DOMAIN:"127.0.0.1",CMD_PORT:"3000",CMD_PROTOCOL_USESSL:"false",CMD_SESSION_SECRET:secret},
  homarr:{SECRET_ENCRYPTION_KEY:placeholder("ENCRYPTION_KEY")},
  joplin:{...pg,POSTGRES_DATABASE:"arcade",POSTGRES_HOST:"db",POSTGRES_PORT:"5432",DB_CLIENT:"pg",APP_PORT:"22300",APP_BASE_URL:url,TRANSCRIBE_ENABLED:"false"},
  journiv:{...db,REDIS_URL:redis,SECRET_KEY:secret},
  kan:{POSTGRES_URL:postgres,NEXT_PUBLIC_BASE_URL:url,BETTER_AUTH_SECRET:secret},
  karakeep:{NEXTAUTH_SECRET:secret,NEXTAUTH_URL:url,MEILI_ADDR:"http://search:7700",MEILI_MASTER_KEY:placeholder("SEARCH_KEY"),BROWSER_WEB_URL:"http://browser:3000"},
  keycloak:{KC_BOOTSTRAP_ADMIN_USERNAME:"visitor",KC_BOOTSTRAP_ADMIN_PASSWORD:admin},
  leantime:{LEAN_DB_HOST:"db",LEAN_DB_USER:"arcade",LEAN_DB_PASSWORD:password,LEAN_DB_DATABASE:"arcade",LEAN_APP_URL:url},
  linkding:{LD_SUPERUSER_NAME:"visitor",LD_SUPERUSER_PASSWORD:admin},
  linkwarden:{...db,NEXTAUTH_SECRET:secret,NEXTAUTH_URL:url+"/api/v1/auth",MEILI_HOST:"http://search:7700",MEILI_MASTER_KEY:placeholder("SEARCH_KEY")},
  listmonk:{LISTMONK_db__host:"db",LISTMONK_db__user:"arcade",LISTMONK_db__database:"arcade",LISTMONK_db__password:password,LISTMONK_db__ssl_mode:"disable",LISTMONK_app__address:"0.0.0.0:9000"},
  lychee:{...standard,DB_CONNECTION:"mysql"},
  matomo:{MATOMO_DATABASE_HOST:"db",MATOMO_DATABASE_USERNAME:"arcade",MATOMO_DATABASE_PASSWORD:password,MATOMO_DATABASE_DBNAME:"arcade"},
  mattermost:{MM_SQLSETTINGS_DRIVERNAME:"postgres",MM_SQLSETTINGS_DATASOURCE:postgres+"?sslmode=disable",MM_SERVICESETTINGS_SITEURL:url},
  mautic:{MAUTIC_DB_HOST:"db",MAUTIC_DB_USER:"arcade",MAUTIC_DB_PASSWORD:password,MAUTIC_DB_NAME:"arcade"},
  mealie:{BASE_URL:url},
  metabase:{MB_ANON_TRACKING_ENABLED:"false"},
  miniflux:{...db,RUN_MIGRATIONS:"1",CREATE_ADMIN:"1",ADMIN_USERNAME:"visitor",ADMIN_PASSWORD:admin},
  monica:standard,"my-idlers":standard,
  n8n:{N8N_ENCRYPTION_KEY:secret,N8N_DIAGNOSTICS_ENABLED:"false"},
  notifuse:{DB_HOST:"db",DB_PORT:"5432",DB_USER:"arcade",DB_PASSWORD:password,DB_NAME:"arcade",SECRET_KEY:secret},
  opengym:{BACKEND:"api",PORT:"3000",NGINX_PORT:"80"},
  opentodo:{OPENTODO_BASE_URL:url,OPENTODO_SETUP_TOKEN:secret},
  "open-webui":{WEBUI_SECRET_KEY:secret,OFFLINE_MODE:"true"},
  "paperless-ngx":{PAPERLESS_REDIS:redis,PAPERLESS_DBHOST:"db",PAPERLESS_DBNAME:"arcade",PAPERLESS_DBUSER:"arcade",PAPERLESS_DBPASS:password,PAPERLESS_SECRET_KEY:secret,PAPERLESS_URL:url},
  pdfding:{REDIS_HOST:"redis",SECRET_KEY:secret},
  photoprism:{PHOTOPRISM_ADMIN_PASSWORD:admin,PHOTOPRISM_SITE_URL:url},
  "pocket-id":{APP_URL:url,ENCRYPTION_KEY:secret},
  postiz:{...db,REDIS_URL:redis,JWT_SECRET:secret,MAIN_URL:url,FRONTEND_URL:url,NEXT_PUBLIC_BACKEND_URL:url+"/api"},
  rallly:{...db,NEXT_PUBLIC_BASE_URL:url,SECRET_PASSWORD:secret,SMTP_HOST:"mail",SMTP_PORT:"1025"},
  "rocket-chat":{MONGO_URL:mongo+"?replicaSet=rs0",ROOT_URL:url,PORT:"3000"},
  rsshub:{CACHE_TYPE:"redis",REDIS_URL:redis,PUPPETEER_WS_ENDPOINT:"ws://browser:3000"},
  "snipe-it":{...standard,DB_CONNECTION:"mysql"},
  sure:{...pg,POSTGRES_HOST:"db",SECRET_KEY_BASE:secret,REDIS_URL:redis,SELF_HOSTED:"true"},
  "tt-rss":{TTRSS_SELF_URL_PATH:url+"/",TTRSS_DB_TYPE:"pgsql",TTRSS_DB_HOST:"db",TTRSS_DB_NAME:"arcade",TTRSS_DB_USER:"arcade",TTRSS_DB_PASS:password},
  tududi:db,tymeslot:{...db,SECRET_KEY_BASE:secret},
  umami:{...db,APP_SECRET:secret,TWO_FACTOR_ENCRYPTION_KEY:placeholder("ENCRYPTION_KEY")},
  vaultwarden:{DOMAIN:url,SIGNUPS_ALLOWED:"true"},
  vikunja:{VIKUNJA_SERVICE_PUBLICURL:url+"/",VIKUNJA_SERVICE_JWTSECRET:secret},
  wekan:{ROOT_URL:url,MONGO_URL:mongo},
  "wiki-js":{DB_TYPE:"postgres",DB_HOST:"db",DB_PORT:"5432",DB_USER:"arcade",DB_PASS:password,DB_NAME:"arcade"},
  wordpress:{WORDPRESS_DB_HOST:"db:3306",WORDPRESS_DB_USER:"arcade",WORDPRESS_DB_PASSWORD:password,WORDPRESS_DB_NAME:"arcade"}
}
const commands={keycloak:["start-dev"],ntfy:["serve"]}
const companions={
  pg:{image:images.pg,environment:pg},
  mysql:{image:images.mysql,environment:{MARIADB_DATABASE:"arcade",MARIADB_USER:"arcade",MARIADB_PASSWORD:password,MARIADB_RANDOM_ROOT_PASSWORD:"1"}},
  mongo:{image:images.mongo},redis:{image:images.redis},
  search:{image:images.search,environment:{MEILI_MASTER_KEY:placeholder("SEARCH_KEY"),MEILI_NO_ANALYTICS:"true"}},
  mail:{image:images.mail},browser:{image:images.browser}
}
function source(p) {
  if(p.image)return {image:p.image}
  const git="https://github.com/"+p.repository+".git"
  if(p.build==="haven")return {build:{context:git+"#"+p.revision}}
  if(p.build==="pocketbase")return {build:{context:"./deploy/catalog",dockerfile:"pocketbase.Dockerfile"}}
  if(!["moodle","suitecrm"].includes(p.build))throw Error("Unknown build source")
  return {build:{context:"./deploy/catalog",dockerfile:"php.Dockerfile",args:{APP:p.id,SOURCE:git,REVISION:p.revision}}}
}

export function plan(id){
  const p=profiles.find(item=>item.id===id)
  if(!p)throw Error("No staging profile")
  const app={...source(p),ports:["127.0.0.1:14325:"+p.port],
    environment:settings[p.id],command:commands[p.id]}
  const services={app}
  for(const type of p.services){
    if(!Object.hasOwn(companions,type))continue
    const name=["pg","mysql","mongo"].includes(type)?"db":type
    services[name]={...companions[type]}
    if(type==="pg"&&["wiki-js","notifuse"].includes(id))services[name].image=images.pg17
  }
  if(p.id==="kan")services.migrate={image:images.kan,environment:{POSTGRES_URL:postgres},depends_on:["db"]}
  if(p.id==="opengym")services.api={image:images.opengym,environment:{PORT:"3000"}}
  if(p.id==="mailflow")services.backend={image:images.mailflow,environment:{...db,DB_HOST:"db",DB_USER:"arcade",DB_PASSWORD:password,DB_NAME:"arcade",JWT_SECRET:secret},depends_on:["db"]}
  if(p.id==="sparkyfitness")services.backend={image:images.sparkyfitness,environment:{SPARKY_FITNESS_DB_HOST:"db",SPARKY_FITNESS_DB_PORT:"5432",SPARKY_FITNESS_DB_USER:"arcade",SPARKY_FITNESS_DB_PASSWORD:password,SPARKY_FITNESS_DB_NAME:"arcade"},depends_on:["db"]}
  if(p.id==="shlink")services.frontend={image:images.frontend}
  if(p.id==="tt-rss"){
    delete app.ports
    services.frontend={image:images["tt-rss"],ports:["127.0.0.1:14325:80"],depends_on:["app"]}
  }
  const dbNames=Object.keys(services).filter(k=>!["app","frontend"].includes(k))
  if(dbNames.length)app.depends_on=dbNames
  for(const service of Object.values(services)){
    service.platform="linux/amd64"
    service.restart="no"
    service.security_opt=["no-new-privileges:true"]
  }
  const review=["license","startup","isolation","browser action","cleanup"]
  if(p.external)review.push("outbound service requirements")
  if(p.archived)review.push("archived source")
  for(const v of p.services){
    if(["worker","model","library","migrate","frontend","backend","mail","provider","mongo"].includes(v))review.push(v+" setup")
  }
  return {name:"arcade-review-"+p.id,services,networks:{default:{internal:true}},
    "x-repo-arcade":{enabled:false,resources:p.resources,review}}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(plan(process.argv[2]),null,2))
}
