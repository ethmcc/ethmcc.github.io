(function () {
  var onReady = function () {
    var content = document.querySelector(".Article-content");
    var toc = document.querySelector(".Article-toc");
    var scrollArea = document.querySelector(".Article-toc-scroll");
    var list = document.querySelector(".Article-toc-list");

    if (!content || !toc || !scrollArea || !list) return;

    var headings = Array.prototype.slice.call(
      content.querySelectorAll("h2, h3, h4, h5, h6")
    );
    if (headings.length < 2) return;
    var prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    var usedIds = Object.create(null);
    headings.forEach(function (heading) {
      if (heading.id) {
        usedIds[heading.id] = true;
        return;
      }

      var base = heading.textContent
        .trim()
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "section";
      var id = base;
      var suffix = 2;
      while (usedIds[id] || document.getElementById(id)) {
        id = base + "-" + suffix;
        suffix += 1;
      }
      heading.id = id;
      usedIds[id] = true;
    });

    var sectionLevel = Math.min.apply(null, headings.map(function (heading) {
      return Number(heading.tagName.slice(1));
    }));
    var sections = [[]]; // Subheadings can precede the first main section.
    var entries = new Map();

    headings.forEach(function (heading) {
      var item = document.createElement("li");
      item.className =
        "Article-toc-item Article-toc-item--" + heading.tagName.toLowerCase();
      if (Number(heading.tagName.slice(1)) === sectionLevel) {
        sections.push([]);
      } else {
        sections[sections.length - 1].push(item);
      }

      var link = document.createElement("a");
      link.href = "#" + encodeURIComponent(heading.id);
      link.textContent = heading.textContent.trim();
      item.appendChild(link);
      list.appendChild(item);
      entries.set(heading.id, { link: link, section: sections.length - 1 });
    });

    var active;
    var navigationTargetId = null;
    var navigationTimer;

    var setActive = function (id, anchor) {
      var entry = entries.get(id);
      if (entry === active) return;

      var anchorTop = anchor && anchor.getBoundingClientRect().top;
      if (active) active.link.removeAttribute("aria-current");
      entry.link.setAttribute("aria-current", "location");

      if (!active || active.section !== entry.section) {
        sections.forEach(function (items, index) {
          var hidden = index < entry.section - 1 || index > entry.section + 2;
          items.forEach(function (item) {
            item.inert = hidden;
            item.hidden = hidden;
          });
        });
      }
      active = entry;
      if (!scrollArea.clientHeight) return;

      if (anchor && !anchor.parentElement.hidden) {
        scrollArea.scrollTop += anchor.getBoundingClientRect().top - anchorTop;
        return;
      }

      var bounds = scrollArea.getBoundingClientRect();
      var rect = entry.link.getBoundingClientRect();
      if (rect.top < bounds.top || rect.bottom > bounds.bottom) {
        scrollArea.scrollTop += rect.top - bounds.top -
          (bounds.height - rect.height) / 2;
      }
    };

    var currentHeadingAtViewport = function () {
      var threshold = Math.min(window.innerHeight * 0.2, 160);
      var current = headings[0];
      headings.some(function (heading) {
        if (heading.getBoundingClientRect().top > threshold) return true;
        current = heading;
        return false;
      });
      return current;
    };

    var finishTocNavigation = function () {
      if (!navigationTargetId) return;

      window.clearTimeout(navigationTimer);
      var targetId = navigationTargetId;
      var targetHeading = document.getElementById(targetId);
      var expectedTop = targetHeading
        ? parseFloat(window.getComputedStyle(targetHeading).scrollMarginTop) || 0
        : 0;
      var targetTop = targetHeading
        ? targetHeading.getBoundingClientRect().top
        : Infinity;
      var atDocumentEnd =
        document.documentElement.scrollHeight -
          (window.scrollY + window.innerHeight) <=
        2;
      var reachedTarget =
        Math.abs(targetTop - expectedTop) <= 8 ||
        (atDocumentEnd && targetHeading && targetTop < window.innerHeight);
      var current = reachedTarget ? targetHeading : currentHeadingAtViewport();
      navigationTargetId = null;
      setActive(current.id, entries.get(targetId).link);
    };

    var scheduleNavigationEnd = function () {
      window.clearTimeout(navigationTimer);
      navigationTimer = window.setTimeout(finishTocNavigation, 220);
    };
    window.addEventListener("scroll", function () {
      if (navigationTargetId) scheduleNavigationEnd();
    }, { passive: true });

    toc.hidden = false;
    setActive(currentHeadingAtViewport().id);

    if ("IntersectionObserver" in window) {
      var observer = new IntersectionObserver(
        function (entries) {
          if (navigationTargetId) return;
          var visible = entries
            .filter(function (entry) { return entry.isIntersecting; })
            .sort(function (a, b) { return a.boundingClientRect.top - b.boundingClientRect.top; });
          if (visible.length) setActive(visible[0].target.id);
        },
        { rootMargin: "-12% 0px -72% 0px", threshold: 0 }
      );
      headings.forEach(function (heading) { observer.observe(heading); });
    }

    list.addEventListener("click", function (event) {
      var link = event.target.closest("a");
      if (!link) return;

      var id = decodeURIComponent(link.hash.slice(1));
      var heading = document.getElementById(id);
      if (!heading) return;

      event.preventDefault();
      navigationTargetId = id;
      setActive(id, link);
      if (window.location.hash !== link.hash) {
        window.history.pushState(null, "", link.hash);
      }

      heading.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "start"
      });
      var expectedTop =
        parseFloat(window.getComputedStyle(heading).scrollMarginTop) || 0;
      if (
        prefersReducedMotion ||
        Math.abs(heading.getBoundingClientRect().top - expectedTop) < 2
      ) {
        finishTocNavigation();
      } else {
        scheduleNavigationEnd();
      }
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onReady);
  } else {
    onReady();
  }
})();
