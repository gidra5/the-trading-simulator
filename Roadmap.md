1. Implement a game page
   1. + Separate current simulation UI into a separate page
   2. Tidy up the PoC
      1. Create a UI kit, implemented on-demand
         1. + buttons - primary, secondary, ghost, icon, danger, disabled
         2. + inputs - number, select, text, textarea, checkbox, range, switch/tab/radio
         3. Chart - line, bar, pie, donut, etc
         4. table
         5. + accordion/collapsible
         6. skill tree
            1. graph view
            2. + tier list view
            3. + frontier sample picker
         7. + dividers
         8. + palette - colors, gradients
         9.  + typography - headings, text, code, links
         10. + tooltips/popovers
         11. + modals/dialogs
         12. themes - light, dark, system
         13. + intl
         14. + svg icons set https://lucide.dev/icons/categories#tools
         15. Assets - images, + fonts, music, sounds, etc
         16. animations
      2. setup keyboard shortcuts in the ui for all actions per tab
      3. Create a new page with a proper game ui with 4 tabs:
         1. + market - the price graph and order placement controls
         2. + account profile - balance, portfolio, orders, liquidations, stats, etc
         3. + economy - clicker mini-game where you earn money
         4. + settings - market display settings, performance dials, feature flags, lang select, etc
         5. desktop first, mobile second, but not neglected
      4. + The layout is header/body[main/sidebar]/footer
      5. setup survival mechanics
         1. + hunger
         2. + sleep
         3. + health
         4. + stress
         5. time management - time to sleep, time to eat, time to work, time to heal
         6. money spending - need to buy food (lower hunger, stress), commodities (lower stress, better sleep, food), medicine (increase health), different quality
      6. Setup progression
         1. + Start with market tab disabled and with economy tab active initially
         2. + allow user to buy upgrade to enable market tab
         3. at money milestones suggest perks (limited or permanent)
         4. + next user can buy upgrade to enable borrowing
         5. the limit orders are initially limited to small amount like 2, then can buy by one them, doubling every 10 buys. Whe hit 100 per buy, allow to buy unlimited
         6. next major upgrade is companies, which unlocks creating a (private) company and interact with other companies
         7. next major upgrade is public companies with investments.
         8. Or instead of company upgrade, you choose skill upgrades, which allows learning industry specific skills
         9. Or instead a management upgrade, which allows you to hire other actors to work for you
         10. Or instead a scientist/engineer upgrade, which allows you to research new technologies
         11. Study points - earned through clicker as well.
         12. you can spend study points to complete new upgrades, write a book/teach your knowledge others, read a book to complete a skill study
      7. + Save system - store simulation and account state in a file/localstorage
         1. + Autosave
         2. + Manual load/save
         3. + Reset
      8. Offline simulation/+ time skip/+ speedup
      9. Multiplayer - play in the same session as other players
         1. Centralized state and simulation on a server
         2. Or P2P with discovery through centralized server 
         3. Local network discovery
      10. Challenges/tasks to direct players?
      11. + Market narrator - a system that would direct and adjust parameters of the market simulation and simulate market events like dump/pump
      12. Native build?
      13. Funding, marketing, discoverability, analytics https://chatgpt.com/c/6a01d729-4d34-8393-aea3-337e52f37b34
         1. Shareable artifacts, like game session stats and results, leaderboards, etc
         2. Setup conversion targets - discord, email, twitter, reddit, steam, patreon, yt, devlog?, etc
         3. Advertise/sell this version
         4. Collect analytics on what features were used and how often, what progress do players make, how often they return back and how many players in total visited https://docs.umami.is/docs/install
2. Full progression system
  1. at some milestones suggest random perks (limited or permanent)
  2. core directions of progression are:
     1. Trading
     2. Investment
     3. Handwork
     4. Management
     5. Science
     6. Engineering
     7. Personal development
  3. the limit orders are initially limited to small amount like 2, then can buy by one them, doubling every 10 buys. Whe hit 100 per buy, allow to buy unlimited
  4. next major upgrade is companies, which unlocks creating a (private) company and interact with other companies
  5. next major upgrade is public companies with investments.
  6. Or instead of company upgrade, you choose skill upgrades, which allows learning industry specific skills
  7. Or instead a management upgrade, which allows you to hire other actors to work for you
  8.  Or instead a scientist/engineer upgrade, which allows you to research new technologies
  9.  Study points - earned through clicker as well.
  10. you can spend study points to complete new upgrades, write a book/teach your knowledge others, read a book to complete a skill study
3. Implement economy simulation
   1. + Resources
   2. Recipes
   3. Exchanges
   4. Regulators, taxes, banks, governments, laws
   5. Hired workers, skills, characters
   6. Science/tech tree
   7. actors/companies
   8. Actor needs/desires - food, water, shelter, clothing, sleep, psyche, etc
   9. Company stats
   10. Capitalism - stocks, bonds, real estate, derivatives (futures, options), dividents, investors, etc
   11. Insincere actors - randomly violate contracts
   12. infrastructure - automation, storage, logistics, etc
   13. map?
   14. Products and marketing
   15. Unique products - rare, limited, exclusive, etc
   16. insider trading
   17. Expiration of products/value decline over time
4. New game+ - you can make children and continue playing with them. Implies family progression
5. Extend economy tab with ui for:
   1. inventory of resources
   2. production of raw resources
   3. crafting of resources
   4. marketplace for trading of resources with other actors
   5. Skill tree - raw handwork, efficiency, engineering skills
   6. Opportunities - randomly generated permanent (or not) bonuses with pros and cons
   7. Hiring other actors to work/supply resources/tech for you based on some contract
   8. Knowledge tree - learn technologies personally or through other recordings. Record learnings for sharing with other actors. Hire teachers
   9. infrastructure - automation, storage, logistics
6. Implement trading platform functions like trading automation, scripts, auctions, arbitrary pairs.
7. Implement an orchestrator/narrator - a system that create a world narrative, economic events, bot behavior, tracks player performance and adjusts game flow/simulations accordingly
8. Time travel
   1. You can revert time to play back the game and try different actions
   2. Some penalty besides reverting the progress as well?
   3. when should it become available? maybe after first 90% loss?
9.  Inventory and resources system
   1. 3 base categories of resources - food, medicine, commodities
      1. Food and medicine are volatile - they decay over time
      2. Food and medicine are essential - they are needed to support critical needs
      3. Commodities are non-essential and non-volatile - primarily tools for buffing yourself, crafting, etc.
10. Crafting system
    1. Recipes - a list of resources, amounts, tools needed for a new resource
    2. base resources are gathered through simple clicker
    3. resulting quality depends on qualities of involved resources/tools and your own skill (unless automated)
11. Full survival mechanics
   1. make food/medicine/commodities with some quality
   2. eat x amount of food, decrease stress a bit, decrease hunger, improve health.
   3. use x amount of medicine to improve health, moderately improve stress.
   4. sleep. 
      1. decrease stress, improves sleep. 
      2. You can interrupt sleep. 
      3. The improvement is initially slow, then get up to speed, on interrupt resets.
      4. during sleep everything is blocked. 
      5. You can time skip to the wake up time. 
      6. Wake up time is randomized with normal distribution around 8 simulated hours of total sleep time in that case. 
      7. if 8 hrs of sleep are met, you restore full sleep.
      8. health very slowly restores, if enough food.
      9. food decreases slower
   5. relaxing
      1. improve stress. 
      2. Commodities improve efficiency of relaxing. 
      3. During relaxing everything is blocked similarly to sleep. 
      4. You can time skip some selected amount of time in this state or interrupt it without much penalty. 
      5. Initially the relaxation slowly reduces stress, then gets to a faster speed proportional to amount of stress. 
      6. stopping relaxing simply resets this process. 
   6. bad states (warning, critical, overflow) should add debuffs, like faster stress gain, slower sleep gain, worse quality of items made, less money earned, decrease in health. The healthier the player, the smaller debuffs are.
   7. perfect state should add buffs, like slower stress gain, faster sleep gain, better quality of items made, more money earned, recover health, etc.
   8. if player is dead, tha game stops and shows a modal with a message and a button to reset the game.
   9. health should decrease only once food/stress/sleep are critical.
12. Endgame
   1. base - you gain enough to manipulate the market and trivially multiply your wealth
13. Story mode?
14. Rouge-like elements that can boost your progression significantly, but lock you in on a specific build.
15. hegemony-like economy (table top game)
    1.  4 kinds of players - gov, capitalist, workers, and the middle class.
    2.  goverment controls laws - immigration, foreign exchange, social services, taxes, bank rates and bonds, worker policies like minimum wage.
    3.  capitalist creates big businesses, hires workers and middle class, and manages bigger finances and trades
    4.  workers, well learn higher education to specialize, make more workers and and earn by working for capitalist and middle class
    5.  middle class in inbetween case, where they own small businesses and can produce on their own, but at the same time can work on capitalists and earn money that way.
16. city builder mechanics
    1.  classic 2d orthographic view of the land
        1.  landscape features like height, rivers, forests and natural habitat (flora and fauna), roads, different kinds of ground, minerals, weather
        2.  cities, transport, living buildings, storage buildings, offices, production lines, energy generators, factories and other industrial infrastructure
        3.  recreational buildings like parks and stuff
        4.  logistics
