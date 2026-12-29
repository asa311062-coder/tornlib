s=$1; n=$((s*3)); rm -f /tmp/k${s}_*; shift
node "$(dirname "$0")/shot.mjs" "{0:'priest',4:'knight',1:'darwin'}" "{0:'knight',1:'pyro',2:'knight',4:'mage'}" "__TL.unitAction(0,1,'skill',1,$([ $s = 2 ] && echo 4 || echo 1))" "$1" /tmp/k$s ${2:-800} ${3:-450} ${4:-0} 1 "(()=>{const u=Object.values(__TL.G.state.units).find(u=>u.cid==='darwin');u.st.evo=$n;u.evo={fire:$n}})()"
