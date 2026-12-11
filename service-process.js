(() => {
  const section = document.querySelector('.process');
  const tablist = section.querySelector('.serviceTabs');
  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));

  function selectTab(index) {
    section.dataset.service = panels[index].id;
    tabs.forEach((tab, i) => {
      const active = i === index;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[i].inert = !active;
      panels[i].setAttribute('aria-hidden', String(!active));
    });
  }

  tabs.forEach((tab, i) => {
    panels[i].setAttribute('role', 'tabpanel');
    panels[i].setAttribute('aria-labelledby', tab.id);
    panels[i].tabIndex = 0;
    tab.addEventListener('click', () => selectTab(i));
    tab.addEventListener('keydown', event => {
      const destination = {
        ArrowRight: (i + 1) % tabs.length,
        ArrowLeft: (i - 1 + tabs.length) % tabs.length,
        Home: 0,
        End: tabs.length - 1
      }[event.key];
      if (destination === undefined) return;
      event.preventDefault();
      selectTab(destination);
      tabs[destination].focus({preventScroll: true});
    });
  });

  selectTab(0);
  tablist.hidden = false;
})();
