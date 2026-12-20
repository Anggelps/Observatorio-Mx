(function () {
  function renderSections() {
    var grid = document.getElementById('sections-grid');
    if (!grid || !window.OBSERVATORIO_SECTIONS || !window.ObservatorioI18n) return;
    var t = window.ObservatorioI18n.t;

    grid.innerHTML = '';
    window.OBSERVATORIO_SECTIONS.forEach(function (sec) {
      var card = document.createElement('article');
      var statusClass = sec.status === 'active' ? 'is-active' : (sec.status === 'more' ? 'is-more' : 'is-coming');
      card.className = 'section-card ' + statusClass;

      var badgeClass = sec.status === 'active' ? 'badge-active' : (sec.status === 'more' ? 'badge-more' : 'badge-soon');
      var badgeKey = sec.status === 'active' ? 'badgeAvailable' : (sec.status === 'more' ? 'badgeExpanding' : 'badgeSoon');

      var footerHtml = '';
      if (sec.status === 'active' && sec.href) {
        footerHtml = '<a class="card-cta" href="' + sec.href + '">' + t('cardOpen') + '</a>';
      } else if (sec.status === 'more' && sec.href) {
        footerHtml = '<a class="card-cta" href="' + sec.href + '">' + t('cardContributeCta') + '</a>';
      } else {
        footerHtml = '<span class="panel-subtitle">' + t('cardSoonHint') + '</span>';
      }

      card.innerHTML =
        '<div>' +
          '<div class="card-top">' +
            '<span class="badge ' + badgeClass + '">' + t(badgeKey) + '</span>' +
          '</div>' +
          '<h3 class="card-title">' + t(sec.titleKey) + '</h3>' +
          '<p class="card-desc">' + t(sec.descKey) + '</p>' +
        '</div>' +
        '<div>' + footerHtml + '</div>';

      grid.appendChild(card);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderSections);
  } else {
    renderSections();
  }
  if (window.ObservatorioI18n) {
    window.ObservatorioI18n.onChange(renderSections);
  }
})();
