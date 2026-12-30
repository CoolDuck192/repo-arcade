# Catalog trial checks

December 20, 2026. The 134 additions were launched in private US Daytona containers using the launcher image and startup code. Chrome opened the application URL and counted visible controls on the initial page. Each row records a successful attempt with HTTP 200, at least one control and cleanup. Timings include setup, page inspection and cleanup. They are single observations and can change with image caching and migrations.

These checks cover the first interactive screen, which can be a login form, installation wizard or workspace. They do not establish that sign-in, workflows, provider integrations, mail, AI, uploads or every action works. Use sample data. For the 20 apps marked **Launcher**, return to the launcher and end the session explicitly because the browser isolates the app tab. For **Either**, the launcher also monitors the app tab for closure. All sessions end 10 minutes after the app is ready.

| App | First screen controls | Test seconds | Close from |
| --- | ---: | ---: | --- |
| [Activepieces](https://github.com/activepieces/activepieces) | 8 | 24 | Either |
| [Actual Budget](https://github.com/actualbudget/actual) | 7 | 11 | Launcher |
| [Answer](https://github.com/apache/answer) | 2 | 21 | Either |
| [ArchiveBox](https://github.com/ArchiveBox/ArchiveBox) | 5 | 13 | Launcher |
| [Audiobookshelf](https://github.com/advplyr/audiobookshelf) | 6 | 19 | Either |
| [Baserow](https://github.com/baserow/baserow) | 7 | 178 | Either |
| [Beszel](https://github.com/henrygd/beszel) | 7 | 19 | Launcher |
| [Blinko](https://github.com/blinkospace/blinko) | 7 | 56 | Either |
| [BookStack](https://github.com/BookStackApp/BookStack) | 9 | 25 | Either |
| [Bugsink](https://github.com/bugsink/bugsink) | 5 | 35 | Launcher |
| [ByteStash](https://github.com/jordan-dalby/ByteStash) | 4 | 20 | Either |
| [Calibre Web](https://github.com/janeczku/calibre-web) | 5 | 11 | Either |
| [Changedetection](https://github.com/dgtlmoon/changedetection.io) | 60 | 38 | Either |
| [Checkmate](https://github.com/bluewave-labs/Checkmate) | 8 | 55 | Either |
| [Chevereto](https://github.com/chevereto/chevereto) | 5 | 47 | Either |
| [ChurchCRM](https://github.com/ChurchCRM/CRM) | 20 | 17 | Either |
| [Code Server](https://github.com/coder/code-server) | 2 | 31 | Either |
| [CommaFeed](https://github.com/Athou/commafeed) | 5 | 31 | Either |
| [Convos](https://github.com/convos-chat/convos) | 6 | 18 | Either |
| [Dashy](https://github.com/lissy93/dashy) | 10 | 31 | Either |
| [Directus](https://github.com/directus/directus) | 7 | 19 | Launcher |
| [Docmost](https://github.com/docmost/docmost) | 6 | 69 | Either |
| [DocuSeal](https://github.com/docusealco/docuseal) | 10 | 29 | Either |
| [DokuWiki](https://github.com/dokuwiki/dokuwiki) | 18 | 30 | Either |
| [Easy!Appointments](https://github.com/alextselegidis/easyappointments) | 16 | 15 | Either |
| [Etherpad](https://github.com/ether/etherpad) | 4 | 57 | Either |
| [Excalidraw](https://github.com/excalidraw/excalidraw) | 30 | 10 | Either |
| [FCaptcha](https://github.com/WebDecoy/FCaptcha) | 1 | 17 | Either |
| [Fider](https://github.com/getfider/fider) | 4 | 36 | Either |
| [Firefly III](https://github.com/firefly-iii/firefly-iii) | 10 | 20 | Launcher |
| [Flarum](https://github.com/flarum/framework) | 14 | 17 | Either |
| [flatnotes](https://github.com/dullage/flatnotes) | 4 | 15 | Either |
| [Forgejo](https://codeberg.org/forgejo/forgejo) | 21 | 27 | Either |
| [FreeScout](https://github.com/freescout-help-desk/freescout) | 6 | 20 | Either |
| [FreshRSS](https://github.com/FreshRSS/FreshRSS) | 6 | 8 | Launcher |
| [Fusion](https://github.com/0x2E/fusion) | 2 | 19 | Either |
| [Ghost](https://github.com/TryGhost/Ghost) | 15 | 141 | Either |
| [Gitea](https://github.com/go-gitea/gitea) | 18 | 19 | Either |
| [GlitchTip](https://gitlab.com/glitchtip/glitchtip-backend) | 6 | 26 | Launcher |
| [Gokapi](https://github.com/Forceu/Gokapi) | 12 | 7 | Either |
| [Gonic](https://github.com/sentriz/gonic) | 5 | 18 | Either |
| [Gotify](https://github.com/gotify/server) | 10 | 18 | Either |
| [Grimmory](https://github.com/grimmory-tools/grimmory) | 6 | 48 | Launcher |
| [Grocy](https://github.com/grocy/grocy) | 5 | 35 | Either |
| [Haven](https://github.com/havenweb/haven) | 6 | 146 | Either |
| [HedgeDoc](https://github.com/hedgedoc/hedgedoc) | 18 | 18 | Either |
| [Homarr](https://github.com/homarr-labs/homarr) | 2 | 11 | Either |
| [HomeBox](https://github.com/sysadminsmedia/homebox) | 12 | 7 | Launcher |
| [Homer](https://github.com/homer-dashboard/homer) | 21 | 18 | Either |
| [Joplin Server](https://github.com/laurent22/joplin) | 6 | 18 | Either |
| [Journiv](https://github.com/journiv/journiv-app) | 4 | 39 | Either |
| [Kan](https://github.com/kanbn/kan) | 7 | 28 | Either |
| [Karakeep](https://github.com/karakeep-app/karakeep) | 6 | 24 | Either |
| [Kavita](https://github.com/Kareadita/Kavita) | 6 | 34 | Either |
| [Keycloak](https://github.com/keycloak/keycloak) | 4 | 51 | Either |
| [Komga](https://github.com/gotson/komga) | 9 | 32 | Either |
| [Leantime](https://github.com/Leantime/leantime) | 6 | 32 | Either |
| [Linkding](https://github.com/sissbruecker/linkding) | 5 | 19 | Launcher |
| [Linkwarden](https://github.com/linkwarden/linkwarden) | 4 | 77 | Either |
| [Listmonk](https://github.com/knadh/listmonk) | 5 | 14 | Either |
| [LubeLogger](https://github.com/hargata/lubelog) | 3 | 21 | Either |
| [Lychee](https://github.com/LycheeOrg/Lychee) | 4 | 63 | Either |
| [MailFlow](https://github.com/maathimself/mailflow) | 5 | 29 | Either |
| [Matomo](https://github.com/matomo-org/matomo) | 1 | 44 | Either |
| [Mattermost](https://github.com/mattermost/mattermost) | 4 | 72 | Either |
| [Mautic](https://github.com/mautic/mautic) | 2 | 95 | Either |
| [Mealie](https://github.com/mealie-recipes/mealie) | 12 | 32 | Either |
| [MediaWiki](https://github.com/wikimedia/mediawiki) | 1 | 26 | Either |
| [Memos](https://github.com/usememos/memos) | 8 | 8 | Either |
| [Metabase](https://github.com/metabase/metabase) | 2 | 85 | Either |
| [MicroBin](https://github.com/szabodanika/microbin) | 18 | 21 | Either |
| [Miniflux](https://github.com/miniflux/v2) | 3 | 12 | Either |
| [Monica](https://github.com/monicahq/monica) | 27 | 38 | Either |
| [Moodle](https://github.com/moodle/moodle) | 8 | 152 | Either |
| [My Idlers](https://github.com/cp6/my-idlers) | 6 | 17 | Either |
| [n8n](https://github.com/n8n-io/n8n) | 6 | 21 | Launcher |
| [Navidrome](https://github.com/navidrome/navidrome) | 5 | 22 | Either |
| [Nextcloud](https://github.com/nextcloud/server) | 10 | 50 | Either |
| [NocoDB](https://github.com/nocodb/nocodb) | 12 | 55 | Either |
| [NoteDiscovery](https://github.com/gamosoft/NoteDiscovery) | 14 | 18 | Either |
| [Notifuse](https://github.com/Notifuse/notifuse) | 31 | 12 | Either |
| [Ntfy](https://github.com/binwiederhier/ntfy) | 9 | 18 | Either |
| [Ocular](https://github.com/simonwep/ocular) | 25 | 12 | Either |
| [Open DroneLog](https://github.com/arpanghosh8453/open-dronelog) | 30 | 28 | Either |
| [openGym](https://github.com/DuarteSantos8/openGym) | 6 | 25 | Either |
| [OpenTodo](https://github.com/OpenTodoApp/OpenTodo) | 5 | 15 | Either |
| [Open WebUI](https://github.com/open-webui/open-webui) | 3 | 93 | Either |
| [Paisa](https://github.com/ananthakumaran/paisa) | 45 | 14 | Either |
| [Paperless-ngx](https://github.com/paperless-ngx/paperless-ngx) | 3 | 33 | Launcher |
| [PasswordPusher](https://github.com/pglombardo/PasswordPusher) | 11 | 39 | Either |
| [PdfDing](https://codeberg.org/mrmn/PdfDing) | 8 | 45 | Launcher |
| [PhotoPrism](https://github.com/photoprism/photoprism) | 6 | 13 | Either |
| [Pinry](https://github.com/pinry/pinry) | 7 | 35 | Either |
| [Pocketbase](https://ganigeorgiev.com/pocketbase/pocketbase) | 5 | 7 | Launcher |
| [Pocket ID](https://github.com/pocket-id/pocket-id) | 5 | 22 | Either |
| [Postiz](https://github.com/gitroomhq/postiz-app) | 7 | 24 | Either |
| [Poznote](https://github.com/timothepoznanski/Poznote) | 6 | 9 | Launcher |
| [PrivateBin](https://github.com/PrivateBin/PrivateBin) | 15 | 9 | Either |
| [Pydio Cells](https://github.com/pydio/cells) | 3 | 16 | Either |
| [Rallly](https://github.com/lukevella/rallly) | 3 | 27 | Either |
| [Readeck](https://codeberg.org/readeck/readeck) | 5 | 9 | Either |
| [Rocket.Chat](https://github.com/RocketChat/Rocket.Chat) | 5 | 31 | Either |
| [Roundcube](https://github.com/roundcube/roundcubemail) | 3 | 12 | Either |
| [RSS-Bridge](https://github.com/RSS-Bridge/rss-bridge) | 1112 | 21 | Either |
| [RSSHub](https://github.com/DIYgod/RSSHub) | 15 | 9 | Either |
| [SerpBear](https://github.com/towfiqi/serpbear) | 3 | 30 | Either |
| [Shiori](https://github.com/go-shiori/shiori) | 4 | 21 | Either |
| [Shlink](https://github.com/getshlink/shlink) | 6 | 30 | Either |
| [SilverBullet](https://github.com/silverbulletmd/silverbullet) | 6 | 21 | Either |
| [Slink](https://github.com/andrii-kryvoviaz/slink) | 10 | 9 | Either |
| [Snipe-IT](https://github.com/grokability/snipe-it) | 7 | 56 | Either |
| [SparkyFitness](https://github.com/CodeWithCJ/SparkyFitness) | 10 | 95 | Either |
| [Stirling PDF](https://github.com/Stirling-Tools/Stirling-PDF) | 5 | 55 | Either |
| [Storyteller](https://gitlab.com/storyteller-platform/storyteller) | 6 | 8 | Either |
| [SuiteCRM](https://github.com/SuiteCRM/SuiteCRM) | 10 | 121 | Either |
| [Sure](https://github.com/we-promise/sure) | 6 | 76 | Either |
| [The Lounge](https://github.com/thelounge/thelounge) | 3 | 20 | Either |
| [Tiny Tiny RSS](https://github.com/tt-rss/tt-rss) | 9 | 48 | Either |
| [Traggo](https://github.com/traggo/server) | 6 | 16 | Either |
| [Transmute](https://github.com/transmute-app/transmute) | 6 | 68 | Either |
| [TREK](https://github.com/liketrek/TREK) | 8 | 45 | Launcher |
| [TriliumNext](https://github.com/TriliumNext/Trilium) | 1 | 19 | Launcher |
| [Tududi](https://github.com/chrisvel/tududi) | 5 | 46 | Launcher |
| [Tymeslot](https://github.com/Tymeslot/tymeslot) | 7 | 90 | Either |
| [Typemill](https://github.com/typemill/typemill) | 4 | 21 | Either |
| [Umami](https://github.com/umami-software/umami) | 4 | 70 | Either |
| [Uptime Kuma](https://github.com/louislam/uptime-kuma) | 5 | 41 | Either |
| [Vaultwarden](https://github.com/dani-garcia/vaultwarden) | 5 | 8 | Either |
| [Vikunja](https://github.com/go-vikunja/vikunja) | 9 | 8 | Either |
| [Wallabag](https://github.com/wallabag/wallabag) | 9 | 35 | Either |
| [Wealthfolio](https://github.com/wealthfolio/wealthfolio) | 2 | 19 | Either |
| [WeKan](https://github.com/wekan/wekan) | 8 | 57 | Either |
| [Wiki.js](https://github.com/requarks/wiki) | 5 | 26 | Launcher |
| [WordPress](https://github.com/WordPress/WordPress) | 2 | 18 | Either |
