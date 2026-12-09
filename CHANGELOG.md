# [1.22.0](https://github.com/andri5/testingndrih/compare/v1.21.3...v1.22.0) (2026-12-09)


### Features

* **validation:** roll out field rules and SQLi checks across forms ([6205370](https://github.com/andri5/testingndrih/commit/62053708b17d7d08ea5ae080f5ac5cd350f5663f))

## [1.21.3](https://github.com/andri5/testingndrih/compare/v1.21.2...v1.21.3) (2026-12-09)


### Bug Fixes

* **ui:** restyle reset password requirements to brand soft teal ([f3fd316](https://github.com/andri5/testingndrih/commit/f3fd31619f142ebe3e075ea31f87e461fda47ee2))

## [1.21.2](https://github.com/andri5/testingndrih/compare/v1.21.1...v1.21.2) (2026-12-09)


### Bug Fixes

* **ui:** keep forgot-password errors on the form ([c05f3d1](https://github.com/andri5/testingndrih/commit/c05f3d107603933143c25c7134e705633ce9d7bc))

## [1.21.1](https://github.com/andri5/testingndrih/compare/v1.21.0...v1.21.1) (2026-12-07)


### Bug Fixes

* **ui:** full-width save bug button and stacked bug cards on mobile ([327a6b1](https://github.com/andri5/testingndrih/commit/327a6b104032a4f85f0a8f184a1fb685dc9305f9))

# [1.21.0](https://github.com/andri5/testingndrih/compare/v1.20.0...v1.21.0) (2026-12-07)


### Bug Fixes

* **auth:** enforce role access matrix so VIEWER stays read-only ([9492022](https://github.com/andri5/testingndrih/commit/94920225e91f04cb1bc05bb06aa9137c27194243))
* **auth:** let VIEWER read team case steps in test runs ([92f28ff](https://github.com/andri5/testingndrih/commit/92f28ffc2949909505fc66693f04b74d7b1ff6c1))
* **cases:** keep side panel save and compact row actions usable with v1.32.0 ([98d1b94](https://github.com/andri5/testingndrih/commit/98d1b9479d3f70c7f056ded3d4fb731d9792f305))
* **deploy:** repair short Telegram notify regex and never fail deploy on notify ([5897d9d](https://github.com/andri5/testingndrih/commit/5897d9ddaea65535d7e546e335fd17a2f80224ea))
* **deploy:** telegram card lists changes since previous successful deploy ([248f702](https://github.com/andri5/testingndrih/commit/248f702c6a12ff92c7bcc707d495e46db1cbee4d))
* **test-runs:** let viewer and lead read all team runs as read-only and v1.29.0 ([1948781](https://github.com/andri5/testingndrih/commit/1948781576f7c346557c2ed83f858c2b63e43962))
* **ui:** clarify empty checklist, trim tips, resizable panes, short Telegram notify ([ceea955](https://github.com/andri5/testingndrih/commit/ceea955fc67fab9065efc65104880ebaf09aaf17))
* **ui:** collapse Cases row actions into Move and overflow menu ([abdf791](https://github.com/andri5/testingndrih/commit/abdf791220036001599151f158a0eb7edfec1be1))
* **ui:** keep tooltips from being clipped by the scroll container ([ca2155a](https://github.com/andri5/testingndrih/commit/ca2155aa6ca6a7f5386b3dab9ae1b7348cfbf070))
* **ui:** remove duplicate Save button from case side panel header with v1.34.0 ([1f56a94](https://github.com/andri5/testingndrih/commit/1f56a94d7b48acb5dc92f824e872dfd811bb3510))
* **ui:** restore missing comma in security help steps ([b1725ac](https://github.com/andri5/testingndrih/commit/b1725ac4206126bb2a6f2f36cb5c9f45869719b2))
* **ui:** tooltips use white surface instead of black ([d822e68](https://github.com/andri5/testingndrih/commit/d822e6832a2779744b831ec7ce54feb792ffba38))


### Features

* **cases:** add folder picker on new blank case form with v1.31.0 ([828c52b](https://github.com/andri5/testingndrih/commit/828c52bc638a68058d783e4d5b9a1ea7149be267))
* **cases:** add project filter and eyecatching folder move picker with v1.30.0 ([29a31bb](https://github.com/andri5/testingndrih/commit/29a31bb5f839b0b04eb89bc27c4a6a534525badd))
* **cases:** use project-prefix sequential scenario codes with v1.33.0 ([704f37d](https://github.com/andri5/testingndrih/commit/704f37df0c03167f34bbb742636c092308856dd5))
* **security:** add owasp top 10 coverage, sql injection form guards, and v1.21.0 ([cec291c](https://github.com/andri5/testingndrih/commit/cec291c2b8261f057171124a4d84da1f8a080596))
* **test-runs:** add attempt count and retest in open runs ([6145e34](https://github.com/andri5/testingndrih/commit/6145e3415cd03a8a5d89804130b9976d24dfeb90))
* **test-runs:** add shareable report links plus PDF and Excel export and v1.27.0 ([8c7a95b](https://github.com/andri5/testingndrih/commit/8c7a95bbb86f3ec033a5d16598d1b2bd8cb42d94))
* **test-runs:** show related bugs in share PDF Excel and full colored progress labels with v1.28.0 ([b038633](https://github.com/andri5/testingndrih/commit/b038633153fa9047ec3bfc09ed75cfea2d9e3a78))
* **ui:** add role tips and edit/delete for test runs ([d9b4b05](https://github.com/andri5/testingndrih/commit/d9b4b05886dba18ca390630a5fce451556187daf))
* **ui:** add testiny-style module-feature folders and v1.25.0 ([35169a3](https://github.com/andri5/testingndrih/commit/35169a390fbde23436e586d44cf78f328a4d4db0))
* **ui:** apply Lab QA cool theme, mesh background, and v1.23.0 ([ccacd36](https://github.com/andri5/testingndrih/commit/ccacd36688f9a4c9a865e35359b5ac3dc97432d9))
* **ui:** auto-advance to next case after test run result and v1.26.0 ([4a23ef2](https://github.com/andri5/testingndrih/commit/4a23ef2cac56611ad489ecdfb226d5310f729b18))
* **ui:** mobile overlays, severity chips, slim help, and v1.24.0 ([b1d1205](https://github.com/andri5/testingndrih/commit/b1d120582f698fc0a4fef8ed4ff1a862d29fbb6d))
* **ui:** paginate Cases and Test Runs at 15 per page ([4d45b28](https://github.com/andri5/testingndrih/commit/4d45b280668cf6fe4b9e61021c6e0e14546186ea))
* **ui:** simplify case workflow, tools groups, dashboard, and v1.22.0 ([250aaf0](https://github.com/andri5/testingndrih/commit/250aaf0566985bc103a8eaf62862dfb01fd0fc1f))
* **ui:** split Admin from Settings into /admin ([82aca9a](https://github.com/andri5/testingndrih/commit/82aca9a61d452b4e15603263740fe1abfd377877))
* **ui:** teal + coffee brand palette, page subtitles, responsive fixes ([04fc79e](https://github.com/andri5/testingndrih/commit/04fc79e75c356427de10d923abb4ac4b765a67fc))

# [1.20.0](https://github.com/andri5/testingndrih/compare/v1.19.0...v1.20.0) (2026-11-25)

### Features

* **manual-qa:** Manual Run checklist, case Details/Attachments/Runs/History, multi-case Test Runs
* **ui:** Cases vocabulary, Create Manual primary, collapsible feature folders, hide Analytics/Execution
* **ui:** side-panel step edit with autosave, drag-and-drop reorder, editable case title
* **qa:** step attachments + paste screenshot; expected-result image paste
* **roles:** USER Manual QA menus simplified; Environments moved under Tools

### Bug Fixes

* **qa:** keep unsaved step edits when adding steps in the case side panel
* **qa:** renumber steps after single delete (no gaps like 1, 5, 6)

### Docs

* add `docs/MANUAL_QA.md`; update How to use help modal for QA flows

# [1.19.0](https://github.com/andri5/testingndrih/compare/v1.18.0...v1.19.0) (2026-08-04)


### Features

* add shareable run links and clearer public vs internal URL UX ([e7b63f1](https://github.com/andri5/testingndrih/commit/e7b63f1cba5919b795dff3ceda150a9ed2a1e808))

# [1.18.0](https://github.com/andri5/testingndrih/compare/v1.17.0...v1.18.0) (2026-08-04)


### Features

* **agent:** harden P2 with durable AgentJob queue and execution results ([f2fe4f6](https://github.com/andri5/testingndrih/commit/f2fe4f6d41c82dfd5139f5e148625e4ba7b1f6da))

# [1.17.0](https://github.com/andri5/testingndrih/compare/v1.16.0...v1.17.0) (2026-08-04)


### Bug Fixes

* **ci:** stabilize executionController error-path tests ([43c72ed](https://github.com/andri5/testingndrih/commit/43c72edccd6227fc0cc8c6c931917c23664d259e))


### Features

* ship product roadmap slices (landing, P1-P2 MVP, growth, scale) ([f9fa61e](https://github.com/andri5/testingndrih/commit/f9fa61ec0cf2c2ac80c7d057f3b178eb27046f92))

# [1.16.0](https://github.com/andri5/testingndrih/compare/v1.15.9...v1.16.0) (2026-08-04)


### Features

* **execution:** block cloud Run for private/VPN targets (P0) ([f38d64f](https://github.com/andri5/testingndrih/commit/f38d64f66080c13346fda28c8742d8ff2493d2bb))

## [1.15.9](https://github.com/andri5/testingndrih/compare/v1.15.8...v1.15.9) (2026-08-03)


### Bug Fixes

* **execution:** open scenario URL on run and restrict Quick Record to admin ([44d2c0f](https://github.com/andri5/testingndrih/commit/44d2c0f28d44c54b61a39fb05e56a735c0f80fad))

## [1.15.8](https://github.com/andri5/testingndrih/compare/v1.15.7...v1.15.8) (2026-08-03)


### Bug Fixes

* **recorder:** stop CSP-blocked fetch/iframe auto-connect ([4c45169](https://github.com/andri5/testingndrih/commit/4c4516968973f6cfde2b4e607bc93d0d1d15fa66))

## [1.15.7](https://github.com/andri5/testingndrih/compare/v1.15.6...v1.15.7) (2026-08-03)


### Bug Fixes

* **recorder:** auto-connect via hidden iframe and direct fetch ([1801569](https://github.com/andri5/testingndrih/commit/1801569e982906808d8c5d7f7924a6b7670f0180))

## [1.15.6](https://github.com/andri5/testingndrih/compare/v1.15.5...v1.15.6) (2026-08-03)


### Bug Fixes

* **ci:** exclude Playwright bridge E2E from default Jest suite ([9182373](https://github.com/andri5/testingndrih/commit/9182373b89ad9bb8ab9f6f7c267fcd41a037a28e))
* **recorder:** only ACK when client-direct steps are stored ([c900575](https://github.com/andri5/testingndrih/commit/c900575e752741d5c930292e6c43ccd4594f3964))
* **recorder:** sync client-direct steps to app UI reliably ([56aa90d](https://github.com/andri5/testingndrih/commit/56aa90d5544df1c6efd8265b544d8e791719d2c6))

## [1.15.5](https://github.com/andri5/testingndrih/compare/v1.15.4...v1.15.5) (2026-07-30)


### Bug Fixes

* **recorder:** reconnect bridge via about:blank under COOP ([528bc4c](https://github.com/andri5/testingndrih/commit/528bc4c689bfef04a277bae7d60e76910e4eb67c))

## [1.15.4](https://github.com/andri5/testingndrih/compare/v1.15.3...v1.15.4) (2026-07-30)


### Bug Fixes

* **recorder:** never fetch client-step under target CSP ([fe0e8ee](https://github.com/andri5/testingndrih/commit/fe0e8eec5f2bb83c3a2ade5342c101d1ddb89f63))

## [1.15.3](https://github.com/andri5/testingndrih/compare/v1.15.2...v1.15.3) (2026-07-30)


### Bug Fixes

* **recorder:** make client-gate open-target clickable ([783b7d6](https://github.com/andri5/testingndrih/commit/783b7d6db3e9d21a68a5375f3d563081565af60e))

## [1.15.2](https://github.com/andri5/testingndrih/compare/v1.15.1...v1.15.2) (2026-07-30)


### Bug Fixes

* **deploy:** include release notes in Telegram notify ([3e48326](https://github.com/andri5/testingndrih/commit/3e4832626f7a6e4a04f2c43a833a679750e8a516))

## [1.15.1](https://github.com/andri5/testingndrih/compare/v1.15.0...v1.15.1) (2026-07-30)


### Bug Fixes

* **recorder:** bridge steps via postMessage under CSP connect-src ([d0567a7](https://github.com/andri5/testingndrih/commit/d0567a7ea92f2f51501e058ea7c7af2a1418a84a))

# [1.15.0](https://github.com/andri5/testingndrih/compare/v1.14.6...v1.15.0) (2026-07-29)


### Features

* **recorder:** dual overview for public vs internal targets ([1cac2f2](https://github.com/andri5/testingndrih/commit/1cac2f2c0a93219d7dd24392d624a08b5fc57e3c))

## [1.14.6](https://github.com/andri5/testingndrih/compare/v1.14.5...v1.14.6) (2026-07-29)


### Bug Fixes

* **recorder:** default to client-direct for visual fidelity ([2549b73](https://github.com/andri5/testingndrih/commit/2549b73d2606fab3862fbcf775af7e19de38affc))

## [1.14.5](https://github.com/andri5/testingndrih/compare/v1.14.4...v1.14.5) (2026-07-29)


### Bug Fixes

* **recorder:** csp-safe inline inject for client-direct ([3dde21b](https://github.com/andri5/testingndrih/commit/3dde21bd9e8137f24643be08e91e771aaab91020))

## [1.14.4](https://github.com/andri5/testingndrih/compare/v1.14.3...v1.14.4) (2026-07-29)


### Bug Fixes

* **recorder:** client-direct mode for private/intranet targets ([2067ade](https://github.com/andri5/testingndrih/commit/2067ade7d87329a6335b5435f90e3602fae01d67))

## [1.14.3](https://github.com/andri5/testingndrih/compare/v1.14.2...v1.14.3) (2026-07-28)


### Bug Fixes

* **recorder:** harden proxy recording and browser runner ([750326f](https://github.com/andri5/testingndrih/commit/750326f296803abda84027b47b9d205559c6bd35))

## [1.14.2](https://github.com/andri5/testingndrih/compare/v1.14.1...v1.14.2) (2026-06-22)


### Bug Fixes

* **ci:** add retry to production smoke health probe ([74dcb30](https://github.com/andri5/testingndrih/commit/74dcb304e1814370c218097f1eda02759baa45a8))

## [1.14.1](https://github.com/andri5/testingndrih/compare/v1.14.0...v1.14.1) (2026-06-18)


### Bug Fixes

* **landing:** refine header footer and remove hamburger ([2a6ae88](https://github.com/andri5/testingndrih/commit/2a6ae880f6f229091d048c64e321d159d49441f8))

# [1.14.0](https://github.com/andri5/testingndrih/compare/v1.13.1...v1.14.0) (2026-06-18)


### Features

* **landing:** english default, quick wins, about animations ([63f2ede](https://github.com/andri5/testingndrih/commit/63f2edebeb28ae2330b877057d2e4dba88795739))

## [1.13.1](https://github.com/andri5/testingndrih/compare/v1.13.0...v1.13.1) (2026-06-18)


### Bug Fixes

* **ui:** coffee brand logo, carousel, steps animation, user admin ([d9b3e1e](https://github.com/andri5/testingndrih/commit/d9b3e1e2ac9f0c79b5b9b7aeb9b3ff489839284a))

# [1.13.0](https://github.com/andri5/testingndrih/compare/v1.12.1...v1.13.0) (2026-06-18)


### Features

* landing feedback, menu assignment, and web analytics ([cd599b7](https://github.com/andri5/testingndrih/commit/cd599b7a200c284a2b0d6b88990ecbe8e4c66b47))

## [1.12.1](https://github.com/andri5/testingndrih/compare/v1.12.0...v1.12.1) (2026-06-18)


### Bug Fixes

* **landing:** improve responsive layout on About and public pages ([c08b1e9](https://github.com/andri5/testingndrih/commit/c08b1e9fead1dfa38316774a269d2c597709678a))

# [1.12.0](https://github.com/andri5/testingndrih/compare/v1.11.3...v1.12.0) (2026-06-18)


### Features

* **landing:** add About page and public 404 ([7539c75](https://github.com/andri5/testingndrih/commit/7539c75c429a5e1326abc4ac1ff45785c6a785c3))

## [1.11.3](https://github.com/andri5/testingndrih/compare/v1.11.2...v1.11.3) (2026-06-18)


### Bug Fixes

* **deploy:** build Docker from Actions checkout, skip rsync ([6cf057e](https://github.com/andri5/testingndrih/commit/6cf057e59ebd971ada1c8b1cb9fe2070f4d8fe74))

## [1.11.2](https://github.com/andri5/testingndrih/compare/v1.11.1...v1.11.2) (2026-06-18)


### Bug Fixes

* **deploy:** sync from Actions checkout instead of git fetch on VPS ([278f689](https://github.com/andri5/testingndrih/commit/278f6899778ed77e6e25d3d5bdf114a31307c1f5))

## [1.11.1](https://github.com/andri5/testingndrih/compare/v1.11.0...v1.11.1) (2026-06-18)


### Bug Fixes

* **deploy:** harden production deploy pipeline for VPS ([de4f071](https://github.com/andri5/testingndrih/commit/de4f071aa213fe71ed8e198ef1ddcb9d44f5fd46))

# [1.11.0](https://github.com/andri5/testingndrih/compare/v1.10.4...v1.11.0) (2026-06-18)


### Bug Fixes

* **deploy:** pass AI env vars to Docker and add prod AI configure workflow ([65d8464](https://github.com/andri5/testingndrih/commit/65d8464d3c0426963e95ec2b289009eb3a004dee))
* **test:** update scenario list handler test for tag and favorites ([a1d526a](https://github.com/andri5/testingndrih/commit/a1d526abdc14b2c6545b4ff38f2a19fea6537dbd))


### Features

* add AI assistant, bilingual landing page, and SEO ([a1a3816](https://github.com/andri5/testingndrih/commit/a1a3816d509b6c50870c16c0b860cab399020063))
* add user environments, scenario tags, and run diff ([bb78575](https://github.com/andri5/testingndrih/commit/bb785752df46c0be0305a8f1ed12ae44686934e1))

## [1.10.4](https://github.com/andri5/testingndrih/compare/v1.10.3...v1.10.4) (2026-06-17)


### Bug Fixes

* **monitor:** tolerate deploy downtime and maintenance in prod health checks ([e7d540f](https://github.com/andri5/testingndrih/commit/e7d540f8e16d1fcbb11ab9620f19120e4d5b5682))

## [1.10.3](https://github.com/andri5/testingndrih/compare/v1.10.2...v1.10.3) (2026-06-15)


### Bug Fixes

* **ci:** simplify release-to-prod pipeline and remove duplicate deploy ([bcfb2f8](https://github.com/andri5/testingndrih/commit/bcfb2f8ee53f56d1c034be1697b61cbf6db6ea1a))

## [1.10.2](https://github.com/andri5/testingndrih/compare/v1.10.1...v1.10.2) (2026-06-15)


### Bug Fixes

* **deploy:** always rebuild app image and dispatch deploy after release ([2bb7315](https://github.com/andri5/testingndrih/commit/2bb73153259d2cd486a9967c225ae653ff3008b9))

## [1.10.1](https://github.com/andri5/testingndrih/compare/v1.10.0...v1.10.1) (2026-06-15)


### Bug Fixes

* **deploy:** always deploy after release and force fresh app rebuild ([5895585](https://github.com/andri5/testingndrih/commit/5895585447bba20d99456db31208010fe37e5648))

# [1.10.0](https://github.com/andri5/testingndrih/compare/v1.9.2...v1.10.0) (2026-06-15)


### Features

* **ui:** unify pastel soft buttons, custom selects, and step results ([a8fa07e](https://github.com/andri5/testingndrih/commit/a8fa07eb43c453b1dda4990d7368b6c90a2a7bc9))

## [1.9.2](https://github.com/andri5/testingndrih/compare/v1.9.1...v1.9.2) (2026-06-15)


### Bug Fixes

* **deploy:** stop repeated Telegram notifications on prod deploy ([4c4bc71](https://github.com/andri5/testingndrih/commit/4c4bc7121a25659283083903414b8a7dd360aecc))
* **security:** remove exposed credentials from docs and examples ([4478769](https://github.com/andri5/testingndrih/commit/447876971728f6903ecd7d8c28b8f7f21d1f82d3))

## [1.9.1](https://github.com/andri5/testingndrih/compare/v1.9.0...v1.9.1) (2026-06-12)


### Bug Fixes

* **ci:** move production smoke out of main CI pipeline ([5bcf79e](https://github.com/andri5/testingndrih/commit/5bcf79e660a5d310335258506ba6de4d229ceca6))
* **ci:** stabilize Run Test Scenario and Production Monitor workflows ([0b7c326](https://github.com/andri5/testingndrih/commit/0b7c326fed38e6d152d494a41388ef0ed718ca57))
* **e2e:** stub health fetch in production smoke browser tests ([d5b6793](https://github.com/andri5/testingndrih/commit/d5b67938d4e0a509364c7ec4e897c208c114e0f4))

# [1.9.0](https://github.com/andri5/testingndrih/compare/v1.8.0...v1.9.0) (2026-06-12)


### Bug Fixes

* **ci:** skip health monitor on localhost; show committer names in Telegram ([4498011](https://github.com/andri5/testingndrih/commit/4498011f7d686ce1d39bb599e9d6b92b2f977073))


### Features

* reliable CI deploy and maintenance down page ([fe3b782](https://github.com/andri5/testingndrih/commit/fe3b782307e2caa19b7c212757e4981e91fd548f))

# [1.8.0](https://github.com/andri5/testingndrih/compare/v1.7.0...v1.8.0) (2026-06-12)


### Features

* **frontend:** add coffee cup favicon for browser tab ([387b100](https://github.com/andri5/testingndrih/commit/387b10039ce25e5b681195ad6fdc6848019988e0))

# [1.7.0](https://github.com/andri5/testingndrih/compare/v1.6.0...v1.7.0) (2026-06-12)


### Bug Fixes

* **ci:** harden production smoke tests and add use_main deploy ([a1ccd58](https://github.com/andri5/testingndrih/commit/a1ccd583a1ee8a4beefea44a85c18e4142a0dbbf))
* **deploy:** add production recovery script and resilient deploy ([43fe11b](https://github.com/andri5/testingndrih/commit/43fe11bdf0b25c6b49ef687f82db4a8074510d67))


### Features

* **deploy:** playful telegram notify with changelog and authors ([5671cd3](https://github.com/andri5/testingndrih/commit/5671cd3a6c4699e8de3b6509f8b5091685d807ac))
* **deploy:** telegram notification on production deploy ([1405f73](https://github.com/andri5/testingndrih/commit/1405f73974a5e14ebad6698f648845a2accb1704))

# [1.6.0](https://github.com/andri5/testingndrih/compare/v1.5.0...v1.6.0) (2026-06-11)


### Bug Fixes

* **ci:** platform E2E strict mode and production smoke job ([e903172](https://github.com/andri5/testingndrih/commit/e903172254b17ff1bfee35bc8cd62b87faa11ed9))
* **e2e:** align platform E2E with admin-only tools and issues widget ([bb3626f](https://github.com/andri5/testingndrih/commit/bb3626fadf66e1fbc803c16535cf5ceb432667e9))


### Features

* light theme, role-based access, execution UX, visual regression admin ([79eba29](https://github.com/andri5/testingndrih/commit/79eba29ff1f480c6fb477426a9d9e8f4c9bd09df))

# [1.5.0](https://github.com/andri5/testingndrih/compare/v1.4.0...v1.5.0) (2026-06-10)


### Features

* **admin:** add inactive user status to user management ([ba01a45](https://github.com/andri5/testingndrih/commit/ba01a45f807e93964c66501f8fd023c73ca7c270))

# [1.4.0](https://github.com/andri5/testingndrih/compare/v1.3.0...v1.4.0) (2026-06-10)


### Features

* **admin:** add USER activity log for monitoring last actions ([39fe65e](https://github.com/andri5/testingndrih/commit/39fe65e53a483f9f96d5c2a9acd5ff4e3650a1f8))

# [1.3.0](https://github.com/andri5/testingndrih/compare/v1.2.0...v1.3.0) (2026-06-10)


### Features

* **admin:** add full user CRUD in Settings user management ([39fac7b](https://github.com/andri5/testingndrih/commit/39fac7b2ad09cf09a8545a0c714ddf1376f6ec5d))

# [1.2.0](https://github.com/andri5/testingndrih/compare/v1.1.11...v1.2.0) (2026-06-10)


### Bug Fixes

* **e2e:** align platform navigation tests with admin Tools menu ([262443c](https://github.com/andri5/testingndrih/commit/262443c658acd4b2b7fabef85a1e438dc8deba52))
* **e2e:** mock /auth/me response shape for refreshUser on load ([ed54791](https://github.com/andri5/testingndrih/commit/ed547913ca3b4f8ccbc64aef17f4dcc07fc3d7a8))


### Features

* **platform:** add user roles, admin access control, and auth improvements ([66e0840](https://github.com/andri5/testingndrih/commit/66e08403e4823fa9bfe00b323b73641a6ff4f81a))

## [1.1.11](https://github.com/andri5/testingndrih/compare/v1.1.10...v1.1.11) (2026-06-10)


### Bug Fixes

* **auth:** move Turnstile captcha from forgot-password to reset-password page ([e890a69](https://github.com/andri5/testingndrih/commit/e890a6934583877ab56ea1fd8435cf940feea0a3))

## [1.1.10](https://github.com/andri5/testingndrih/compare/v1.1.9...v1.1.10) (2026-06-10)


### Bug Fixes

* **auth:** use FRONTEND_URL from env for reset links in production ([343ff96](https://github.com/andri5/testingndrih/commit/343ff964892ef6c9cea8c293220ba8433932afbe))

## [1.1.9](https://github.com/andri5/testingndrih/compare/v1.1.8...v1.1.9) (2026-06-10)


### Bug Fixes

* **docker:** pass SMTP and FRONTEND_URL env vars to app container ([be82197](https://github.com/andri5/testingndrih/commit/be82197a3ae9360e3e00fe9107557df32b39f790))

## [1.1.8](https://github.com/andri5/testingndrih/compare/v1.1.7...v1.1.8) (2026-06-10)


### Bug Fixes

* **auth:** enhance forgot password flow with captcha and SMTP branding ([46c07b3](https://github.com/andri5/testingndrih/commit/46c07b339cd4e0e9647f400ad89afa5f68df1eaa))

## [1.1.7](https://github.com/andri5/testingndrih/compare/v1.1.6...v1.1.7) (2026-06-10)


### Bug Fixes

* **auth:** fix Turnstile ready() conflict with defer script tag ([99c4a90](https://github.com/andri5/testingndrih/commit/99c4a908100e22077e85c217ce3df27fa7e6cf0f))

## [1.1.6](https://github.com/andri5/testingndrih/compare/v1.1.5...v1.1.6) (2026-06-10)


### Bug Fixes

* **auth:** preload Turnstile script and inject site key in SPA ([d19b921](https://github.com/andri5/testingndrih/commit/d19b92112c80a121073729ec2e43c9c73919fdeb))

## [1.1.5](https://github.com/andri5/testingndrih/compare/v1.1.4...v1.1.5) (2026-06-10)


### Bug Fixes

* **auth:** load Turnstile captcha reliably on production ([e72183d](https://github.com/andri5/testingndrih/commit/e72183d30799227216ae37479d1b14190359d2b5))

## [1.1.4](https://github.com/andri5/testingndrih/compare/v1.1.3...v1.1.4) (2026-06-10)


### Bug Fixes

* **ci:** deploy via self-hosted runner on VPS ([b90ae57](https://github.com/andri5/testingndrih/commit/b90ae5721ec45c40ea36d3d66e7b6ec955011323))

## [1.1.3](https://github.com/andri5/testingndrih/compare/v1.1.2...v1.1.3) (2026-06-10)


### Bug Fixes

* **auth:** render Turnstile captcha and allow Cloudflare in CSP ([872044e](https://github.com/andri5/testingndrih/commit/872044e98f5a02d944f0167a3511b152cc86c304))

## [1.1.2](https://github.com/andri5/testingndrih/compare/v1.1.1...v1.1.2) (2026-06-10)


### Bug Fixes

* **ci:** protect production data and stabilize deploy pipeline ([caff8b3](https://github.com/andri5/testingndrih/commit/caff8b36f6eb85ffdd4807bcbe8274df9de923e4))

## [1.1.1](https://github.com/andri5/testingndrih/compare/v1.1.0...v1.1.1) (2026-06-10)


### Bug Fixes

* **ci:** trigger deploy after Release workflow completes ([65dac8d](https://github.com/andri5/testingndrih/commit/65dac8df150f3d12b51f6b13355a6f032075dc29))
* **test:** update auth controller tests for captcha and name validation ([51acfad](https://github.com/andri5/testingndrih/commit/51acfad75aadca581892181c1a28d4ca9c37e4b5))

# [1.1.0](https://github.com/andri5/testingndrih/compare/v1.0.2...v1.1.0) (2026-06-09)


### Features

* **security:** validate production secrets and add admin password rotation ([9358bb0](https://github.com/andri5/testingndrih/commit/9358bb0bde844f1c5671a83a65957fb65dfd9ba2))

## [1.0.2](https://github.com/andri5/testingndrih/compare/v1.0.1...v1.0.2) (2026-06-09)


### Bug Fixes

* **docker:** skip database seed on redeploy unless RUN_SEED=true ([9cc4165](https://github.com/andri5/testingndrih/commit/9cc4165380347280be3894ae593711b1c6e9b976))

## [1.0.1](https://github.com/andri5/testingndrih/compare/v1.0.0...v1.0.1) (2026-06-09)


### Bug Fixes

* **ci:** trigger deploy after Release workflow completes ([05f9433](https://github.com/andri5/testingndrih/commit/05f943337b375f9f4bc323be487ae7ff87ad4646))

# 1.0.0 (2026-06-09)


### Bug Fixes

* alert component backgrounds adapt to light theme ([fdd2089](https://github.com/andri5/testingndrih/commit/fdd2089486bc6e3fcb13135148bfcc7bf33cd099))
* **browserMatrixService:** Phase 1B complete - all 22 tests passing ([ad1e0c5](https://github.com/andri5/testingndrih/commit/ad1e0c598e4a33da4800cccd0ad32a92dc782d81))
* **browserMatrixService:** Phase 1B progress - improve test setup and mocks ([5e58884](https://github.com/andri5/testingndrih/commit/5e58884d163c6f468890de79394499f26fc0c7ff))
* CI/CD - fix npm install working-dirs and remove qase routes from e2e tests ([8d1fd86](https://github.com/andri5/testingndrih/commit/8d1fd860b882d7f6fc7c6d4647d1298b280bd954))
* **ci:** add package-lock and stabilize CI workflow ([2158958](https://github.com/andri5/testingndrih/commit/2158958f6b250880bd4f75c1bc9bb0b988be5d86))
* **ci:** correct production domain to testsambilngopi.com ([ee763cb](https://github.com/andri5/testingndrih/commit/ee763cb2104667db00b360686ca7005b1c109ba6))
* **ci:** install Rollup Linux native binding for E2E build ([c2198ef](https://github.com/andri5/testingndrih/commit/c2198ef0211c4e3ebf32f5da5f9d9b754759ab85))
* **ci:** run Rollup install step from repo root ([c01752e](https://github.com/andri5/testingndrih/commit/c01752e0a456af0e81a1836b42472cef8301d956))
* correct i18n implementation in ReportsPage TrendChart component ([c85492b](https://github.com/andri5/testingndrih/commit/c85492bf143205d5c9041a5a849926554938abf9))
* downgrade vite to 5.4.0 for stability and LightningCSS compatibility ([efe5645](https://github.com/andri5/testingndrih/commit/efe564550361fe1c90f1263ef44519df6d02e2b2))
* execution result cards adapt to light theme ([3ae7c85](https://github.com/andri5/testingndrih/commit/3ae7c859faac48cfe5f0213ea8ff6185b7098c7c))
* executionService.simple test - use correct API params (userId first) ([92e1b43](https://github.com/andri5/testingndrih/commit/92e1b43d891ae7052af0d71b3795033ce8cedeba))
* **executionService:** Phase 1C - remove console.error, improve async cleanup ([f35bf1e](https://github.com/andri5/testingndrih/commit/f35bf1e91ad0f8e21744f3fdb07d26e80e025e97))
* fix commitlint invalid rule name ([15dced3](https://github.com/andri5/testingndrih/commit/15dced36eeca31bc3e3616ffcaeb67676921c128))
* fix frontend error message handling for recorder API ([bb85b76](https://github.com/andri5/testingndrih/commit/bb85b765e137b3e484e8e484cace3e53d5736070))
* **frontend:** improve theme consistency, quick record auto-start, and translation ([19d8f2e](https://github.com/andri5/testingndrih/commit/19d8f2ed771700ec59d5734e3ccf527210284019))
* **i18n:** Fix language switching reactivity on Scenarios page ([c434378](https://github.com/andri5/testingndrih/commit/c4343787c7bc11bb0a0a0552bbd37d5401c24142))
* improve stress test error logging and add debug endpoint ([7aee867](https://github.com/andri5/testingndrih/commit/7aee867d9271aa1f57b4320eba21dae1cd82ccd4))
* install babel-jest and mock reportService in executionController test ([ffeb9cd](https://github.com/andri5/testingndrih/commit/ffeb9cda38f25fe5d016e0fe81b65f073335f7fd))
* **integration:** add test steps to workflow tests with correct NAVIGATE type ([16a1570](https://github.com/andri5/testingndrih/commit/16a1570b11ada876a0839f7f94897631782af955))
* **integration:** auth tests - use message field instead of error field ([8124f6b](https://github.com/andri5/testingndrih/commit/8124f6b88b345f02e336cbc5c998d37b360dbd26))
* **integration:** correct scenario response field from .id to .scenario.id ([21bba21](https://github.com/andri5/testingndrih/commit/21bba211f904963e931ab51e68a4553c4b70a3c1))
* **integration:** disable rate limiting in test environment and add cross-env ([575a2d1](https://github.com/andri5/testingndrih/commit/575a2d18514e8776cf2dcad3a1708235996fe830))
* **integration:** normalize response structure handling for scenario endpoints ([cdd7d56](https://github.com/andri5/testingndrih/commit/cdd7d567925ddbd7ab10a3eaacbcd31c92073d24))
* **parallelExecutionService:** Phase 1A stabilization - fix all 18 tests ([7992b8c](https://github.com/andri5/testingndrih/commit/7992b8c16ebadd75cf9ad87354b7aeaa097bf20d))
* **Phase 1D:** Logger implementation & console replacement ([2b23369](https://github.com/andri5/testingndrih/commit/2b2336996991059c52aa9b2b6b88b8b2e6eecea9))
* recorder steps not saved - use Playwright exposeFunction to capture steps directly ([9883858](https://github.com/andri5/testingndrih/commit/988385874454ebf9e6b9311628c734bad530bb11))
* **recorder:** open visible browser for recording and fix stepNumber race condition ([1c799c1](https://github.com/andri5/testingndrih/commit/1c799c1778a1c0287cee51887e10f9959cd68a25))
* remove e2e tests job, simplify to unit tests only ([f48e843](https://github.com/andri5/testingndrih/commit/f48e8439751ae43f2a1154f725f3bd5a3fdde2ea))
* remove npm cache (package-lock.json not in git) ([42babf3](https://github.com/andri5/testingndrih/commit/42babf3245c14226d5fa8c5ba6f68a85c8d3ec10))
* remove target specification from vite config for vite 8.0+ compatibility ([726cd81](https://github.com/andri5/testingndrih/commit/726cd81d876d7074834ba216a8b72999e0f0f698))
* resolve npm vulnerabilities and add better error handling in workflows ([00ff32c](https://github.com/andri5/testingndrih/commit/00ff32c22f959ee70dc629630c9b2161af40d99b))
* resolve theme, language, and styling bugs ([da740fc](https://github.com/andri5/testingndrih/commit/da740fc3d51d35545071b0c2dcd1351dc016b654)), closes [#1A1A1](https://github.com/andri5/testingndrih/issues/1A1A1) [#E0E0E2](https://github.com/andri5/testingndrih/issues/E0E0E2) [#2D2D2](https://github.com/andri5/testingndrih/issues/2D2D2) [#1A1A1](https://github.com/andri5/testingndrih/issues/1A1A1) [#DDDDE0](https://github.com/andri5/testingndrih/issues/DDDDE0) [#1A1A1](https://github.com/andri5/testingndrih/issues/1A1A1) [#2D2D2](https://github.com/andri5/testingndrih/issues/2D2D2) [#DDDDE0](https://github.com/andri5/testingndrih/issues/DDDDE0)
* search parameter mismatch q -> query to match backend API ([c4c066c](https://github.com/andri5/testingndrih/commit/c4c066c6f7940ba74e98e2f7cda3c8e13c04aa3f))
* search response structure mismatch - map total/hasMore to pagination object ([e52cb5c](https://github.com/andri5/testingndrih/commit/e52cb5c4cad90021973d4bf73a3feee18487330d))
* **steps:** prevent unique constraint error on step creation ([56cfc15](https://github.com/andri5/testingndrih/commit/56cfc15d9b8468e539096322cbcf5a51bd7fd20b))
* **test:** browserMatrixService - rename methods to match implementation ([c82867c](https://github.com/andri5/testingndrih/commit/c82867c58ecafd7b2202b144e20e4250ea28d0dc))
* update github actions to v4 (deprecation fix) ([8568c76](https://github.com/andri5/testingndrih/commit/8568c76a697ae1305877fbe9bfad4a86fa7ebf21))
* update github actions to v5 for Node.js 24 support ([aa0daec](https://github.com/andri5/testingndrih/commit/aa0daec4ab9ae8df56f3a46dc77e478c92ea247f))


### Features

* add 404 NotFoundPage and MaintenancePage ([5011d77](https://github.com/andri5/testingndrih/commit/5011d77fa2533893e3f8a9b9f10a376b60f04966))
* add complete i18n support to Layout and Dashboard ([5953dd2](https://github.com/andri5/testingndrih/commit/5953dd21ddf7996367b54055247167b3a9eff5f2))
* add complete i18n translations to ExecutionPage, ChainsPage, ScenariosPage, and ReportsPage ([542950e](https://github.com/andri5/testingndrih/commit/542950ee96e8b079ad5d0445764de0e718f3ce3b))
* add cross-browser testing support (Feature [#3](https://github.com/andri5/testingndrih/issues/3)) ([5b2fd36](https://github.com/andri5/testingndrih/commit/5b2fd36d5727ffdd84164f0b268e74ab80fc6386))
* add docker support for backend and frontend services ([96f339c](https://github.com/andri5/testingndrih/commit/96f339c5e87bb1a50f6b3e053807e30179f16b1c))
* add ErrorBoundary, OfflineBanner, 403 ForbiddenPage, 500 ServerErrorPage ([d07afa8](https://github.com/andri5/testingndrih/commit/d07afa88aab4b75c49decc2b5d355c9049e4ff7c))
* add node-fetch dependency for integration tests ([e2e38b3](https://github.com/andri5/testingndrih/commit/e2e38b3bdc579a14289b0ba4cf6492d8c7e0d1a1))
* add platform features and visual regression testing ([a476bbe](https://github.com/andri5/testingndrih/commit/a476bbe5eeb31568298c3aaf8140fdeab6ac1e7c))
* add profile picture upload, testing features, and reorganize project structure ([e29bb3e](https://github.com/andri5/testingndrih/commit/e29bb3ed132bdd57c6c97fe165c0a2e1f7fba9d1))
* add SessionExpiredPage and redirect 401 to /session-expired ([901e973](https://github.com/andri5/testingndrih/commit/901e973905cf75425e8e4abe9d3d1ab45f2cf6e1))
* add test analysis intelligence and loading states ([11a961b](https://github.com/andri5/testingndrih/commit/11a961b9ee80fb085cb7bcb539c18c9aba973e38))
* add test results dashboard & analytics (Feature [#1](https://github.com/andri5/testingndrih/issues/1)) ([e6bf524](https://github.com/andri5/testingndrih/commit/e6bf524a472b0bf20d7949256b39f0b5a10b6c45))
* **AnalyticsPage:** Phase 2C - add Recharts dashboard with trend, volume, failing steps, and performance charts ([c077e6a](https://github.com/andri5/testingndrih/commit/c077e6ade9284d351c2f545606e09c6bb6ea248f))
* **analytics:** Phase 2A-2B - enhance analytics service and create dashboard endpoints ([933a6c5](https://github.com/andri5/testingndrih/commit/933a6c52444d884537308f349ed82a223c0a3e9a))
* complete dev priority with tests, E2E, CI, and Swagger ([7fd3f08](https://github.com/andri5/testingndrih/commit/7fd3f0883482d3eba9d5fc5dbe69eb11be51da7a))
* enhance PDF exports with bar charts and Indonesian localization ([3a028c1](https://github.com/andri5/testingndrih/commit/3a028c126bffdc62b8ae3cc430767d093311143b))
* **excel:** Add Excel import functionality with preview modal ([ad4869a](https://github.com/andri5/testingndrih/commit/ad4869afb7ac57d3286513801ffe66dcf332f6a0))
* export SchedulerService class for testing ([0ce349a](https://github.com/andri5/testingndrih/commit/0ce349a25091c817691858991f406e353d460df8))
* **help:** add in-app usage guide modal with language toggle ([2a06bdf](https://github.com/andri5/testingndrih/commit/2a06bdfd6ec33743fe69667ae60ddce6c8d7b992))
* PDF/HTML execution report export (P3) ([4b5ebd7](https://github.com/andri5/testingndrih/commit/4b5ebd70951de6d25f2ee67c6d696670ffabae24))
* Priority 2 complete - DRAG gesture + MOCK_ROUTE network mocking ([2fdecdc](https://github.com/andri5/testingndrih/commit/2fdecdc3ee6b63601c7709d115b785d1b9087abb))
* Priority 2/3/4 - advanced step types, video recording, Swagger docs ([eef0929](https://github.com/andri5/testingndrih/commit/eef0929f84edbe07d77fc5f3f559d11f9d1b15ab))
* proxy recorder fix, headed execution with Xvfb, live viewer, cleanup ([6498efc](https://github.com/andri5/testingndrih/commit/6498efce9a3d50130ed0088c4142f251a7dc383c))
* redesign ScenariosPage stats cards - modern icon+number layout ([00f90f0](https://github.com/andri5/testingndrih/commit/00f90f0d70a483cf2f5ebf0d6421938382341b2b))
* redesign stats cards across ExecutionPage, ReportsPage, ScenarioDetailPage ([f18728e](https://github.com/andri5/testingndrih/commit/f18728ea597390b2ddeb211a7f23f71072490b28))
* scenario detail page + test step editor + per-step screenshots ([752faa4](https://github.com/andri5/testingndrih/commit/752faa4416a37309788076fd4b3772c5acc636ca))
* testing validation complete + feature gap analysis - 250 unit tests + 86 E2E tests all pass ([a1e39e3](https://github.com/andri5/testingndrih/commit/a1e39e389ab99b9d4a6d578f457e9dd220448ed6))
* **tests:** Phase 2D - add analytics service and controller test coverage ([9177762](https://github.com/andri5/testingndrih/commit/917776253244aeff6a5c5c3ba81aaa5ecf9af819))
* UI polish - responsive design, dark/light theme, auth pages redesign ([4d55ad6](https://github.com/andri5/testingndrih/commit/4d55ad6aa96982c3dce15945d45ffde3149a6506))
* **ui:** add theme-aware bilingual tooltip component ([06973e8](https://github.com/andri5/testingndrih/commit/06973e8fa73923629229ba126d099cc9b8306524))
* **ui:** Consolidate Import/Template menu and add i18n support ([796ec2d](https://github.com/andri5/testingndrih/commit/796ec2d1c0929fa3c285ddc764dd288a9db729ed))


### BREAKING CHANGES

* Version upgraded to v3.0.0 with new testing capabilities
