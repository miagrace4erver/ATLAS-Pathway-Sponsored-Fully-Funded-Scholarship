(() => {
  const universities = Array.isArray(window.PATHWAY_UNIVERSITIES) ? window.PATHWAY_UNIVERSITIES : [];
  const programmes = Array.isArray(window.PATHWAY_PROGRAMS) ? window.PATHWAY_PROGRAMS : [];
  const params = new URLSearchParams(location.search);
  const institution = universities.find(item => item.id === params.get('id'));
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const formatDate = value => {
    if (!value) return '';
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en', {day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(date);
  };
  if (!institution) {
    document.querySelector('#institution-page').innerHTML = '<nav class="breadcrumb"><a href="index.html">Home</a> / <a href="index.html#directory">Institutions</a></nav><header class="detail-hero"><p class="eyebrow">INSTITUTION PROFILE</p><h1>Choose an institution from the directory</h1><a class="button button-gold" href="index.html#directory">Explore institutions</a></header>';
    return;
  }
  document.title = `${institution.name} | Pathway Atlas`;
  document.querySelector('#institution-name').textContent = institution.name;
  document.querySelector('#institution-country').textContent = institution.country;
  document.querySelector('#institution-breadcrumb').textContent = institution.name;
  document.querySelector('#institution-enroll').href = `index.html?enroll=${encodeURIComponent(institution.id)}#directory`;
  const matches = programmes.filter(program => program.institution === institution.name);
  const cards = document.querySelector('#institution-opportunities');
  cards.innerHTML = matches.map(program => {
    const deadline = formatDate(program.deadline);
    const dateLine = deadline ? `Published application deadline · <time datetime="${escape(program.deadline)}">${escape(deadline)}</time>` : `Application date follows the current provider call.`;
    return `<article class="opportunity-card"><p class="opportunity-type">${escape(program.funding || 'Funding terms vary by call')}</p><h3><a href="scholarship.html?id=${encodeURIComponent(program.id)}">${escape(program.title)}</a></h3><p class="opportunity-provider">${escape(program.provider || '')}</p><p class="opportunity-meta">${escape(program.country || '')} · ${escape((program.level || []).join(', '))}</p><p class="opportunity-date">${dateLine}</p><a class="opportunity-link" href="scholarship.html?id=${encodeURIComponent(program.id)}">Review award details <span aria-hidden="true">&#8599;</span></a></article>`;
  }).join('');
  document.querySelector('#institution-no-matches').hidden = matches.length > 0;
  const metricSource = institution.opportunityMetrics || {};
  const metrics = [['Application deadline', metricSource.deadline],['Published capacity', metricSource.capacity],['Applications received', metricSource.applicationsReceived],['Places allocated', metricSource.placesAllocated],['Confirmed enrolments', metricSource.confirmedEnrolments],['Places remaining', metricSource.remainingPlaces],['Last updated', metricSource.updatedAt]].filter(([,value]) => value !== null && value !== undefined && value !== '');
  if (metrics.length) {
    document.querySelector('#institution-metric-values').innerHTML = metrics.map(([label,value]) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('');
    document.querySelector('#institution-metrics').hidden = false;
  }
})();
