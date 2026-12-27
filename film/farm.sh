#!/bin/bash
# Runs jobs/*.job in name order, one at a time, at low priority. A finished job becomes .done, a failed one .failed.
cd /tmp/claude-0/s/629778717430/scratchpad; mkdir -p jobs/log
while [ ! -e jobs/STOP ]; do
  j=$(ls jobs/*.job 2>/dev/null | head -1)
  if [ -z "$j" ]; then sleep 5; continue; fi
  n=$(basename "$j" .job); mv "$j" "jobs/$n.running"; s=$(date +%s)
  if nice -n 10 bash "jobs/$n.running" > "jobs/log/$n.log" 2>&1; then mv "jobs/$n.running" "jobs/$n.done"; echo "$(date -u +%H:%M:%S) done $n $(( $(date +%s)-s ))s"; else mv "jobs/$n.running" "jobs/$n.failed"; echo "$(date -u +%H:%M:%S) FAILED $n"; tail -3 "jobs/log/$n.log"; fi
done
