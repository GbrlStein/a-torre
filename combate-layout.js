'use strict';
(()=>{const library=document.getElementById('combat-library');const jump=document.getElementById('library-jump');const openFromHash=()=>{if(location.hash==='#combat-library')library.open=true};jump.addEventListener('click',()=>{library.open=true});window.addEventListener('hashchange',openFromHash);openFromHash();})();
