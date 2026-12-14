import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";

describe("Link in Bio Mobile-First Application Suite (Light Theme & PWA)", () => {
  const bioHtmlPath = "views/app-bio.html";

  test("1. views/app-bio.html exists and is non-empty", () => {
    expect(existsSync(bioHtmlPath)).toBe(true);
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html.length).toBeGreaterThan(500);
  });

  test("2. Light theme styles and backgrounds are applied", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain("bg-slate-50");
    expect(html).toContain("text-slate-900");
    expect(html).toContain("bg-white");
  });

  test("3. Core Hyperstack runtime micro-engines are loaded", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain("/vendor/htmx.min.js");
    expect(html).toContain("/htmx-bolt.js");
    expect(html).toContain("/appz.js");
  });

  test("4. Bio Profile Header includes creator details and verified badge", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain("Alex Rivera");
    expect(html).toContain("@alex_hyperstack");
    expect(html).toContain("Verified Creator");
  });

  test("5. Curated link items stack exists with destinations in Links tab", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain("hyperstackhtmx Framework");
    expect(html).toContain("Hypersheet Live Cloud");
    expect(html).toContain("AppzOS Mobile Platform");
    expect(html).toContain("Hypermedia Discord");
  });

  test("6. One-click share profile action is available", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain("Share Profile");
    expect(html).toContain("copyBioUrl");
  });

  test("7. Uninstructed clutter features are completely removed", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).not.toContain("Fuel the Open Source Journey");
    expect(html).not.toContain("Alex Rivera (AMA)");
    expect(html).not.toContain("selectBookingDay");
    expect(html).not.toContain("toggleAudioPreview");
    expect(html).not.toContain("<app-bottom-sheet");
  });

  test("8. 1:1 Component HTML partials exist in views/components/", () => {
    const components = ["bio-profile", "bio-details", "bio-links", "bio-feed", "bio-talk", "bio-navbar", "bio-invite"];
    for (const c of components) {
      const p = `views/components/${c}.html`;
      expect(existsSync(p)).toBe(true);
      const content = readFileSync(p, "utf-8");
      expect(content.length).toBeGreaterThan(50);
    }
  });

  test("9. Go DSL parity: go/components/bio.go implements 1:1 constructors", () => {
    const goBioPath = "go/components/bio.go";
    expect(existsSync(goBioPath)).toBe(true);
    const goCode = readFileSync(goBioPath, "utf-8");
    expect(goCode).toContain("func BioProfile(");
    expect(goCode).toContain("func BioDetails(");
    expect(goCode).toContain("func BioLinkCard(");
    expect(goCode).toContain("func BioFeed(");
    expect(goCode).toContain("func BioTalk(");
    expect(goCode).toContain("func BioInvite(");
    expect(goCode).toContain("func BioNavbar(");
    expect(goCode).toContain("func BioPage(");
  });

  test("10. 4 Tabs under profile: Bio, Links, Feed, and Talk segmented controller", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain("switchTab('bio')");
    expect(html).toContain("switchTab('links')");
    expect(html).toContain("switchTab('feed')");
    expect(html).toContain("switchTab('talk')");
    expect(html).toContain('id="pane-bio"');
    expect(html).toContain('id="pane-links"');
    expect(html).toContain('id="pane-feed"');
    expect(html).toContain('id="pane-talk"');
  });

  test("11. Tab 1 Bio: Name, Relation with you (viewing user), Hobbies, Interests, Goals, Achievements", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain("Relation with You");
    expect(html).toContain('id="bio-relation-badge"');
    expect(html).toContain('id="bio-relation-desc"');
    expect(html).toContain("Hobbies & Rituals");
    expect(html).toContain("Interests");
    expect(html).toContain("2026 Goals");
    expect(html).toContain("Achievements");
    expect(html).toContain("Pour-over coffee");
    expect(html).toContain("Morning 5km runs");
  });

  test("12. Tab 2 Links: Dedicated links tab with search filter", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain('id="link-search"');
    expect(html).toContain("filterLinks");
    expect(html).toContain("Filter links & resources...");
  });

  test("13. Tab 3 Feed: 'what i do now' with only text and emojis", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain("Shipped Hyperstack v1.1 release! Zero-eval signals are 2x faster now 🚀⚡️");
    expect(html).toContain("Brewing fresh Ethiopian natural pour-over ☕️✨");
    expect(html).toContain("Morning 5km run done 🏃‍♂️💨");
    expect(html).toContain("toggleLike");
  });

  test("14. Tab 4 Talk: Digital Clone AI agent answering verified inputs & anonymous toggle", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain("Alex's Clone");
    expect(html).toContain("Ask Anon");
    expect(html).toContain("anon-toggle");
    expect(html).toContain("Do you have a girlfriend?");
  });

  test("15. Invite people feature & collections: Tag, rename collections, set access rules", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain('id="invite-modal"');
    expect(html).toContain("openInviteModal");
    expect(html).toContain("closeInviteModal");
    expect(html).toContain("friends");
    expect(html).toContain("bffs");
    expect(html).toContain("relationship");
    expect(html).toContain("family");
    expect(html).toContain("work");
    expect(html).toContain("church");
    expect(html).toContain("canAccessTab");
    expect(html).toContain("enforceAccessRules");
    expect(html).toContain("generateInvite");
  });

  test("16. Bottom navbar: 2x increased icons & text, 5 tabs (Bio, Links, Feed, Talk, Invite)", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain("<app-navbar");
    expect(html).toContain('mode="float"');
    expect(html).toContain('behavior="always-visible"');
    expect(html).toContain("h-17");
    expect(html).toContain("text-2xl");
    expect(html).toContain("text-xs font-bold");
    expect(html).toContain('id="nav-btn-bio"');
    expect(html).toContain('id="nav-btn-links"');
    expect(html).toContain('id="nav-btn-feed"');
    expect(html).toContain('id="nav-btn-talk"');
    expect(html).toContain('id="nav-btn-invite"');
  });

  test("17. PWA Manifest & Service Worker exist and are properly configured", () => {
    const manifestPath = "public/manifest.json";
    const swPath = "public/sw.js";
    expect(existsSync(manifestPath)).toBe(true);
    expect(existsSync(swPath)).toBe(true);

    const manifest = JSON.parse(readFileSync(manifestPath, "utf-8"));
    expect(manifest.display).toBe("standalone");
    expect(manifest.start_url).toBe("/bio");
    expect(manifest.theme_color).toBe("#f8fafc");

    const sw = readFileSync(swPath, "utf-8");
    expect(sw).toContain("caches.open");
    expect(sw).toContain("/bio");
  });

  test("18. Tiny Self-Learning LLM is integrated for 100% offline talk and interactive training", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain('src="/tiny-llm.js"');
    expect(html).toContain('id="clone-llm-badge"');
    expect(html).toContain('id="teach-drawer"');
    expect(html).toContain("toggleTeachDrawer");
    expect(html).toContain("handleTeachSubmit");
    expect(html).toContain("window.$llm");

    const sw = readFileSync("public/sw.js", "utf-8");
    expect(sw).toContain("/tiny-llm.js");
  });

  test("19. AlexAI acts as middleman with Question Inbox and multi-audience contextual answering", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain('id="inbox-drawer-btn"');
    expect(html).toContain('id="inbox-pending-count"');
    expect(html).toContain('id="inbox-drawer"');
    expect(html).toContain('id="inbox-answer-box"');
    expect(html).toContain("toggleInboxDrawer");
    expect(html).toContain("submitInboxAnswer");
    expect(html).toContain("Where are you now? 📍");
  });

  test("20. Talk view has 2 sub-tabs: Talk and Talk back", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain('id="talk-subtab-talk"');
    expect(html).toContain('id="talk-subtab-talkback"');
    expect(html).toContain("switchTalkSubTab");
    expect(html).toContain('id="subpane-talk"');
    expect(html).toContain('id="subpane-talkback"');

    const componentHtml = readFileSync("views/components/bio-talk.html", "utf-8");
    expect(componentHtml).toContain('id="talk-subtab-talk"');
    expect(componentHtml).toContain('id="talk-subtab-talkback"');
  });

  test("21. Talk sub-tab lists recent unanswered questions first and clicking Talk back switches tabs", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain('id="unanswered-questions-section"');
    expect(html).toContain('id="unanswered-questions-list"');
    expect(html).toContain("Recent Unanswered Questions");
    expect(html).toContain("selectQuestionForTalkBack");
    expect(html).toContain("renderUnansweredQuestions");

    // Verify unanswered questions section appears before talk-stream
    const unansweredIdx = html.indexOf('id="unanswered-questions-section"');
    const streamIdx = html.indexOf('id="talk-stream"');
    expect(unansweredIdx).toBeGreaterThan(-1);
    expect(streamIdx).toBeGreaterThan(-1);
    expect(unansweredIdx).toBeLessThan(streamIdx);
  });

  test("22. Talk back station supports multiple answers to multiple list of people and once-a-year username change", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    expect(html).toContain('id="talkback-question-select"');
    expect(html).toContain('id="talkback-answers-editor"');
    expect(html).toContain("submitTalkBackAnswer");
    expect(html).toContain("@marcus");
    expect(html).toContain("@sarah");
    expect(html).toContain("@priya");
    expect(html).toContain("@mom");
    expect(html).toContain('id="username-modal"');
    expect(html).toContain("checkUsernameCooldown");
    expect(html).toContain("lastUsernameChange");
    expect(html).toContain("365");
  });
  test("23. Talk section looks like a WhatsApp chat with reply comment threads", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    const componentHtml = readFileSync("views/components/bio-talk.html", "utf-8");

    // WhatsApp styling: teal header, beige background, checkmarks
    expect(html).toContain("bg-[#075e54]");
    expect(html).toContain("online");
    expect(html).toContain("WhatsApp middleman");
    expect(html).toContain("#efeae2");
    expect(html).toContain("TODAY");
    expect(html).toContain("✓✓");

    // WhatsApp quoted reply bar and thread actions
    expect(html).toContain('id="whatsapp-reply-bar"');
    expect(html).toContain("replyToQuestionInWhatsApp");
    expect(html).toContain("cancelWhatsAppReply");
    expect(html).toContain("Reply in thread");
    expect(html).toContain("border-[#008069]");

    // Verify component partial parity
    expect(componentHtml).toContain("bg-[#075e54]");
    expect(componentHtml).toContain('id="whatsapp-reply-bar"');
    expect(componentHtml).toContain("WhatsApp middleman");
    expect(componentHtml).toContain("Reply Comment Threads");
  });

  test("24. Strict Single Reply & Single @list Tagging enforcement", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    const componentHtml = readFileSync("views/components/bio-talk.html", "utf-8");

    // Single @list tag selector & exclusive chip container
    expect(html).toContain('id="talkback-single-tags-container"');
    expect(html).toContain('id="single-reply-active-tag"');
    expect(html).toContain("selectSingleReplyTag");
    expect(html).toContain("Select exactly one @list tag");

    // Single reply error banner (rejects multiple answers / multiple @list tags)
    expect(html).toContain('id="single-reply-error-banner"');
    expect(html).toContain('id="single-reply-error-text"');
    expect(html).toContain("onSingleReplyTextInput");
    expect(html).toContain("1 @list tag only • 1 answer");

    // Thread stream rendering active question replies
    expect(html).toContain('id="talkback-thread-stream"');
    expect(html).toContain("renderTalkBackThreads");

    // Check component partial parity
    expect(componentHtml).toContain('id="talkback-single-tags-container"');
    expect(componentHtml).toContain('id="single-reply-error-banner"');
    expect(componentHtml).toContain('id="talkback-thread-stream"');
    expect(componentHtml).toContain("1 @list tag only • 1 answer");
  });
  test("25. Question rate limit: restricts users to ask 1 question per minute", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    const componentHtml = readFileSync("views/components/bio-talk.html", "utf-8");

    // Rate limit banner & countdown timer elements
    expect(html).toContain('id="rate-limit-banner"');
    expect(html).toContain('id="rate-limit-text"');
    expect(html).toContain('id="rate-limit-countdown"');
    expect(html).toContain("1 question/min limit");

    // Rate limit JavaScript logic in app-bio.html
    expect(html).toContain("startRateLimitTimer");
    expect(html).toContain("showRateLimitBanner");
    expect(html).toContain("canUserAskQuestion");
    expect(html).toContain("recordQuestionAsked");
    expect(html).toContain("Rate limit: 1 question per min!");

    // Component partial parity
    expect(componentHtml).toContain('id="rate-limit-banner"');
    expect(componentHtml).toContain('id="rate-limit-countdown"');
    expect(componentHtml).toContain("1 question/min limit");
  });

  test("26. Credit economics: User credits, Alex earned credits & like answer credit transfer", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    const componentHtml = readFileSync("views/components/bio-talk.html", "utf-8");

    // User question credits pill & Alex earned credits badge
    expect(html).toContain('id="talk-user-credits-badge"');
    expect(html).toContain('id="talk-user-credits"');
    expect(html).toContain('id="talk-alex-credits-badge"');
    expect(html).toContain('id="talk-alex-credits"');

    // Like answer button and handler
    expect(html).toContain("like-answer-btn");
    expect(html).toContain("likeAnswerInWhatsApp");
    expect(html).toContain("Like (+1 cr)");
    expect(html).toContain("updateCreditsDisplay");

    // Person G persona added for direct testability
    expect(html).toContain("@persong");
    expect(html).toContain("Person G");

    // Insufficient credits blocking message
    expect(html).toContain("Insufficient credits! You have 0 credits. Cannot ask questions");

    // Component partial parity
    expect(componentHtml).toContain('id="talk-user-credits-badge"');
    expect(componentHtml).toContain('id="talk-user-credits"');
    expect(componentHtml).toContain('id="talk-alex-credits-badge"');
    expect(componentHtml).toContain('id="talk-alex-credits"');
    expect(componentHtml).toContain("like-answer-btn");
    expect(componentHtml).toContain("likeAnswerInWhatsApp");
  });
  test("27. Clean professional text tabs replace bubbly buttons in Talk subtabs", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    const componentHtml = readFileSync("views/components/bio-talk.html", "utf-8");

    // Pure text tabs with active border-b-2 indicator
    expect(html).toContain("border-b-2 border-[#008069] text-[#008069]");
    expect(html).toContain('id="talk-subtab-talk"');
    expect(html).toContain('id="talk-subtab-talkback"');
    expect(html).toContain('id="inbox-drawer-btn"');

    // Verify component partial parity
    expect(componentHtml).toContain("border-b-2 border-[#008069] text-[#008069]");
    expect(componentHtml).toContain('id="talk-subtab-talk"');
    expect(componentHtml).toContain('id="talk-subtab-talkback"');
  });

  test("28. Zero scrollbars everywhere and Flutter-native mobile ergonomics", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    const goBio = readFileSync("go/components/bio.go", "utf-8");

    // Complete removal of visible scrollbars
    expect(html).toContain("scrollbar-width: none !important;");
    expect(html).toContain("display: none !important;");
    expect(html).toContain("-webkit-overflow-scrolling: touch;");
    expect(html).toContain("overscroll-behavior: contain;");

    // Zero scrollbars in Go DSL BioPage
    expect(goBio).toContain("scrollbar-width: none !important;");
    expect(goBio).toContain("display: none !important;");
  });

  test("29. Preloaded 5 to 7 previous realistic questions and answers in talk stream", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    const componentHtml = readFileSync("views/components/bio-talk.html", "utf-8");

    // Preloaded Questions & Answers in stream
    const expectedQuestions = [
      "Where are you now? 📍",
      "What is your morning coffee routine? ☕️",
      "Do you have a girlfriend? 👀",
      "Top projects you are shipping? 🚀",
      "What mechanical keyboard switches do you use? ⌨️",
      "Favorite tech stack for 2026? 💻",
      "Are you free for speaking at the systems conference? 🎤"
    ];

    expect(expectedQuestions.length).toBeGreaterThanOrEqual(5);
    expect(expectedQuestions.length).toBeLessThanOrEqual(7);

    for (const q of expectedQuestions) {
      expect(html).toContain(q);
      expect(componentHtml).toContain(q);
    }

    // Preloaded Asker Handles
    expect(html).toContain("@sarah");
    expect(html).toContain("@marcus");
    expect(html).toContain("@priya");
    expect(html).toContain("@dev_alex");
    expect(html).toContain("@keeb_fan");
    expect(html).toContain("@persong");
    expect(html).toContain("@organizer");

    // Preloaded Answer verification
    expect(html).toContain("im at work, chennai");
    expect(html).toContain("Ethiopian Yirgacheffe");
    expect(html).toContain("currently single");
    expect(html).toContain("Shipping Hyperstack v1.1");
    expect(html).toContain("Boba U4T");
    expect(html).toContain("Zero Node.js, 100% Bun & Go");
  });

  test("30. Unable to send messages error handling when user has no credits", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    const componentHtml = readFileSync("views/components/bio-talk.html", "utf-8");

    // Dedicated No Credits Error Banner
    expect(html).toContain('id="no-credits-error-banner"');
    expect(html).toContain('id="no-credits-error-text"');
    expect(html).toContain("Unable to send message:");
    expect(html).toContain("No credits available");
    expect(html).toContain("claimStarterCredits");
    expect(html).toContain("showNoCreditsErrorBanner");
    expect(html).toContain("hideNoCreditsErrorBanner");

    // Component partial parity
    expect(componentHtml).toContain('id="no-credits-error-banner"');
    expect(componentHtml).toContain("Unable to send message:");
    expect(componentHtml).toContain("No credits available");
  });

  test("31. Distinct URLs for tabs, deep-linking, diagnosis, continuous updates & 2x font readability", () => {
    const html = readFileSync(bioHtmlPath, "utf-8");
    const serverTs = readFileSync("server.ts", "utf-8");
    const serverGo = readFileSync("server.go", "utf-8");

    // Distinct URLs supported in client routing
    expect(html).toContain("updateUrlState");
    expect(html).toContain("handleRouteFromUrl");
    expect(html).toContain("/bio/details");
    expect(html).toContain("/bio/links");
    expect(html).toContain("/bio/feed");
    expect(html).toContain("/bio/talk");
    expect(html).toContain("/bio/talk/back");
    expect(html).toContain("/bio/invite");

    // Distinct URLs supported on Bun and Go servers
    expect(serverTs).toContain('url.pathname.startsWith("/bio/")');
    expect(serverTs).toContain('url.pathname === "/api/bio/diag"');
    expect(serverTs).toContain('url.pathname === "/api/bio/qa"');

    expect(serverGo).toContain('strings.HasPrefix(p, "/bio/")');
    expect(serverGo).toContain('p == "/api/bio/diag"');
    expect(serverGo).toContain('p == "/api/bio/qa"');

    // 2x Font size readability scaling
    expect(html).toContain("text-sm font-bold");
    expect(html).toContain("text-sm text-slate-800 leading-relaxed font-sans");
  });
});
