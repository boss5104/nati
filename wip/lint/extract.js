const fs=require('fs');const h=fs.readFileSync('/home/user/nati/index.html','utf8').split('\n');
const s=h.indexOf('<script>'),e=h.lastIndexOf('</script>');
fs.writeFileSync('app.js',Array(s+1).fill('').concat(h.slice(s+1,e)).join('\n'));
fs.copyFileSync('/home/user/nati/apps-script/Code.gs','code.js');
