(() => {
  const programmes = Array.isArray(window.PATHWAY_PROGRAMS) ? window.PATHWAY_PROGRAMS : [];
  const universities = Array.isArray(window.PATHWAY_UNIVERSITIES) ? window.PATHWAY_UNIVERSITIES : [];
  const root = document.querySelector('#scholarship-content');
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const formatDate = value => {
    if (!value) return '';
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('en', {day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(date);
  };
  const listCard = program => {
    const deadline = formatDate(program.deadline);
    const timing = deadline ? `<p class="opportunity-date">Published application deadline · <time datetime="${escape(program.deadline)}">${escape(deadline)}</time></p>` : `<p class="opportunity-date">Application date follows the current provider call.</p>`;
    return `<article class="opportunity-card"><p class="opportunity-type">${escape(program.funding || 'Funding terms vary')}</p><h2><a href="scholarship.html?id=${encodeURIComponent(program.id)}">${escape(program.title)}</a></h2><p class="opportunity-provider">${escape(program.provider || program.institution || '')}</p><p class="opportunity-meta">${escape(program.country || '')} · ${escape((program.level || []).join(', '))}</p>${timing}<a class="opportunity-link" href="scholarship.html?id=${encodeURIComponent(program.id)}">Review award details <span aria-hidden="true">&#8599;</span></a></article>`;
  };
  const id = new URLSearchParams(location.search).get('id');
  const program = programmes.find(item => item.id === id);
  if (!id) {
    document.title = 'Fully funded scholarships | Pathway Atlas';
    root.innerHTML = `<header class="detail-hero"><p class="eyebrow">GLOBAL SCHOLARSHIP DISCOVERY</p><h1>Fully funded scholarship opportunities</h1><p class="detail-intro">Review selected awards with documented full tuition and living support. Check each provider's eligibility, included costs and application route.</p></header><section class="detail-section"><div class="opportunity-grid opportunity-grid-all">${programmes.map(listCard).join('')}</div></section>`;
    return;
  }
  if (!program) {
    root.innerHTML = '<header class="detail-hero"><p class="eyebrow">SCHOLARSHIP OPPORTUNITY</p><h1>Opportunity details</h1><p class="detail-intro">Use the scholarship directory to find a current provider listing.</p><a class="button button-gold" href="scholarship.html">Browse opportunities</a></header>';
    return;
  }
  document.title = `${program.title} | Pathway Atlas`;
  const date = formatDate(program.deadline);
  let datePanel = `<p class="timeline-copy">Application dates vary by cycle and applicant country. Follow the official provider page for current dates.</p>`;
  if (date) {
    const deadline = new Date(`${program.deadline}T00:00:00Z`);
    const today = new Date();
    const todayUTC = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
    const days = Math.ceil((deadline.getTime() - todayUTC) / 86400000);
    datePanel = `<div class="deadline-panel"><span>APPLICATION DEADLINE</span><time datetime="${escape(program.deadline)}">${escape(date)}</time><p>${days >= 0 ? `${days} days remaining from today, subject to provider rules and timezone.` : 'This published application date has passed; check the provider for any later call.'}</p></div>`;
  }
  const levels = (program.level || []).map(value => `<li>${escape(value)}</li>`).join('');
  const fields = (program.field || []).map(value => `<li>${escape(value)}</li>`).join('');
  const benefits = (program.benefits || []).map(value => `<li>${escape(value)}</li>`).join('');
  const matchedInstitution = universities.find(item => item.name === program.institution);
  const institutionLink = matchedInstitution ? `<a class="text-link" href="institution.html?id=${encodeURIComponent(matchedInstitution.id)}">View ${escape(matchedInstitution.name)} institution profile <span aria-hidden="true">&#8599;</span></a>` : '';
  root.innerHTML = `<header class="detail-hero"><p class="eyebrow">SCHOLARSHIP OPPORTUNITY</p><p class="opportunity-type">${escape(program.funding || 'Funding terms vary by call')}</p><h1>${escape(program.title)}</h1><p class="detail-country">${escape(program.provider || '')} · ${escape(program.country || '')}</p><p class="detail-intro">${escape(program.institution || '')}</p>${datePanel}<a class="button button-gold" href="${escape(program.url)}" target="_blank" rel="noopener noreferrer">Visit official provider <span aria-hidden="true">&#8599;</span></a>${institutionLink}</header><div class="opportunity-detail-grid"><section class="detail-section"><p class="eyebrow">FUNDING COVERAGE</p><h2>What the provider describes</h2><p>${escape(program.coverage || 'Review the official provider call for award coverage.')}</p><p class="detail-small">Coverage can change by programme and award cycle. Confirm which costs are included in the official terms.</p>${benefits ? `<h3>Support categories listed</h3><ul class="plain-list">${benefits}</ul>` : ''}</section><section class="detail-section"><p class="eyebrow">ELIGIBILITY &amp; STUDY</p><h2>Applicant information</h2><p>${escape(program.eligibility || 'Eligibility is set by the official provider.')}</p><h3>Education levels</h3><ul class="plain-list">${levels}</ul><h3>Fields</h3><ul class="plain-list">${fields}</ul></section><section class="detail-section"><p class="eyebrow">APPLICATION ROUTE</p><h2>How to apply</h2><p>${escape(program.applicationRoute || 'The provider may require a separate official application.')}</p><p>${escape(program.requiredDocuments || 'See the current provider call for required documents.')}</p><a class="button button-navy" href="${escape(program.url)}" target="_blank" rel="noopener noreferrer">Read provider requirements <span aria-hidden="true">&#8599;</span></a></section></div>`;
})();
