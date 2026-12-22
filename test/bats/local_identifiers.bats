setup() {
  checker="$BATS_TEST_DIRNAME/../../script/ci/check_local_identifiers.py"
  account=privateaccount
  group=privategroup
  scratch=/tmp/cla''ude
  scratch_id=123
  cd "$BATS_TEST_TMPDIR"
  git init -q
}

@test "local identifier check accepts placeholders and excludes vendored files" {
  mkdir .base
  printf '%s\n' 'USER=user (1000:1000)' 'user : alice (uid=1000) group=bob' \
    '/home/runner/work' 'local/viewer:runtime' 'ghcr.io/ycpss91255-lab/viewer:runtime' \
    'docker.io/library/node:24' 'core.cyc-nuc-002' 'ssh alice@core.cyc-nuc-002' \
    '-rw-r--r-- 1 user bob 123 Dec 9 10:22 evidence.log' \
    'user 2495940 2495839 2 10:22 ? 00:00:00 sleep infinity' \
    '~alice/ws' 'user-mujoco-mjv' 'local/mj-boot-demo' 'my/viewer:local' > clean.log
  printf '%s\n' "/home/$account" > .base/vendor.log
  git add .
  run python3 "$checker"
  [ "$status" -eq 0 ] || { printf '%s\n' "$output"; return 1; }
}

@test "local identifier check rejects private paths, image namespaces and log identities" {
  printf '%s\n' "$scratch-$scratch_id/task" "/home/$account/project" \
    "$account/viewer:runtime" "docker.io/$account/viewer" \
    "USER=$account (1000:1000)" "user : $account (uid=1000) group=$group" \
    "\${USER_NAME} = $account" "\${USER_GROUP} = $group" \
    "docker compose -p ${account}-mujoco up" "Container $account-viewer Started" > 'private evidence.log'
  git add .
  run python3 "$checker"
  [ "$status" -eq 1 ] || { printf '%s\n' "$output"; return 1; }
  for line in {1..10}; do
    [[ "$output" == *"private evidence.log:$line: "* ]] || return 1
  done
  [[ "$output" != *privateaccount* ]]
}

@test "local identifier check fails when a tracked file cannot be read" {
  touch missing.log
  git add missing.log
  rm missing.log
  run python3 "$checker"
  [ "$status" -eq 2 ] || { printf '%s\n' "$output"; return 1; }
  [[ "$output" == *missing.log* ]]
}

@test "local identifier check rejects account identifiers in evidence and prose" {
  printf '%s\n' \
    "-rw-r--r-- 1 $account $group 123 Dec 9 10:22 evidence.log" \
    "$account   2495940   2495839   2   10:22   ?   00:00:00   sleep infinity" \
    "$account 123 0.0 0.1 8192 4096 pts/0 S+ 10:22 0:00 sleep infinity" \
    "== host: ${account}-nuc-002" \
    "ssh ${account}@core.cyc-nuc-002" \
    "~$account/ws" \
    "container name '${account}-mujoco-codex-r5sim-679669'" \
    "${account}-mujoco-mjv" \
    "\`${account}-gazebo-demo\`" \
    "$account/mj-boot-x5byk1hngx" \
    "$scratch/x" \
    "$scratch-abc/x" > evidence.log
  git add evidence.log
  run python3 "$checker"
  for line in {1..12}; do
    [[ "$output" == *"evidence.log:$line: "* ]] || {
      printf 'Missing evidence.log:%s diagnostic\n' "$line"
      return 1
    }
  done
  [ "$status" -eq 1 ]
}

@test "local identifier check rejects private identifiers in additional forms" {
  printf '%s\n' \
    "uid=1000($account)" "gid=1001($group)" "groups=1000(user),1001($group)" \
    "chown -R \"$account:$group\" directory" \
    "COPY --chown=$account:$group source target" \
    "-rw-r--r-- 1 $account:$group 123 Dec 9 10:22 evidence.log" \
    "docker run --rm --volume source:/data $account/viewer" \
    "docker pull $account/viewer" "docker image inspect $account/viewer" \
    "FROM $account/viewer AS build" "  image: '$account/viewer'" \
    "/Users/$account/work" 'C:\Users\'"$account"'\work' 'C:\\Users\\'"$account"'\\work' \
    "/Users/$account" "HOME=/Users/$account" "echo \$HOME -> /Users/$account" \
    'C:\Users\'"$account" '"C:\Users\'"$account"'"' \
    "docker run --gpus all $account/viewer" "docker run --net host $account/viewer" \
    "docker run --shm-size 1g $account/viewer" "docker run --runtime nvidia $account/viewer" \
    "docker run --ipc host $account/viewer" "docker build -t $account/viewer ." \
    "docker push $account/viewer" "docker create $account/viewer" \
    "docker tag local/viewer $account/viewer" "docker image tag local/viewer $account/viewer" \
    "from $account/viewer" "COPY --from=$account/viewer /a /b" \
    "chown $account: file" "chown --from=root $account:$group file" \
    "docker run --rm -e DISPLAY=\"\$DISPLAY\" $account/viewer" \
    "docker run --rm -v \"\$PWD\":/w $account/viewer" \
    "docker container run $account/viewer" "docker container create $account/viewer" \
    "docker run --kernel-memory 1g $account/viewer" \
    "chown $account file" "chown $account.$group file" \
    "-rw-r--r-- 1 $account $group 4.0K Dec 9 10:22 evidence.log" \
    "chown $account:$group" \
    "docker run -e=DISPLAY=desktop $account/viewer" \
    "groups=1000(user),27(sudo),1001($group),999(docker)" \
    "chown www-data:$group file" "/Users/"docker \
    "FROM $account/viewer@sha256:abcd" "docker run $account/viewer@sha256:abcd" \
    "image: $account/viewer@sha256:abcd" \
    "FROM $account/sub/viewer" "docker run --rm -v a:b $account/sub/viewer" \
    "image: $account/sub/viewer@sha256:abcd" \
    "docker save $account/viewer" "docker rmi $account/viewer" \
    "docker history $account/viewer" "docker inspect $account/viewer" \
    "docker pull registry.example/$account/viewer" \
    "docker run registry:5000/$account/viewer" "FROM localhost/$account/viewer" \
    "docker compose run $account/viewer" \
    "crw-rw---- 1 root $group 226, 0 Dec 9 10:22 device" > extra.log
  printf '%s\n' 'docker run --rm \' "  $account/viewer" > continued.log
  git add extra.log continued.log
  run python3 "$checker"
  missing=0
  for ((line = 1; line <= $(wc -l < extra.log); line++)); do
    if [[ "$output" != *"extra.log:$line: "* ]]; then
      printf 'Missing extra.log:%s diagnostic\n' "$line"
      missing=1
    fi
  done
  [[ "$output" == *"continued.log:2: image namespace"* ]] || {
    echo 'Missing continued.log:2 diagnostic'
    missing=1
  }
  [ "$missing" -eq 0 ] || return 1
  [ "$status" -eq 1 ] || return 1
  [[ "$output" != *"$account"* && "$output" != *"$group"* ]]
}

@test "local identifier check accepts placeholders in additional forms" {
  printf '%s\n' \
    'uid=1000(user) gid=1001(runner) groups=1001(runner),0(root)' \
    'uid=1000(user) gid=1000(user) groups=1000(user),27(sudo),999(docker)' \
    'uid=1000(user) gid=1000(user) groups=1000(user),4(adm),24(cdrom),27(sudo),30(dip),46(plugdev),110(lxd)' \
    'groups=1000(user),114(lpadmin),120(sambashare),989(ollama)' \
    '/Users/Shared/work' \
    'groups=1000(user),4(adm),24(cdrom),44(video),46(plugdev)' \
    'chown root:docker /var/run/docker.sock' 'chown www-data:www-data /var/www' \
    '-rw-rw---- 1 root:docker 0 Dec 9 10:22 docker.sock' \
    'chown -R "alice:bob" directory' 'COPY --chown=1000:1001 source target' \
    '-rw-r--r-- 1 user:root 123 Dec 9 10:22 evidence.log' \
    'docker run --rm alice/viewer' 'docker pull bob/viewer' \
    'docker image inspect local/viewer' 'FROM runner/viewer AS build' \
    "  image: 'user/viewer'" 'docker.io/library/node' \
    '/Users/alice/work' 'C:\Users\bob\work' 'C:\\Users\\runner\\work' \
    'https://example.org/path' 'docker run --env-file config/settings node cat directory/file' \
    'FROM nvidia/cuda' 'docker run --rm nvidia/cuda nvidia-smi' \
    'docker build --label "example=quoted -t config/settings " .' \
    '/Users/bob' '"C:\Users\runner"' \
    'chown root directory/file' 'chown --reference=template target' \
    '| no chown hint |' 'ordinary prose uses module/member' \
    'C:\Users\Public\work' 'c:\\users\\public\\work' \
    'FROM continuumio/miniconda3' 'docker pull pytorch/pytorch' \
    'image: selenium/standalone-chrome' 'docker image save grafana/grafana' \
    'docker run bitnami/redis' 'FROM mcr.microsoft.com/dotnet/sdk' \
    'docker pull mcr.microsoft.com/hello-world:latest' \
    'image: alice/sub/viewer@sha256:abcd' \
    'docker pull ghcr.io/ycpss91255-lab/mujoco_web_viewer' \
    'docker run --rm ghcr.io/ycpss91255-lab/mujoco_web_viewer@sha256:abcd' \
    'image: ghcr.io/ycpss91255-lab/mujoco_web_viewer' \
    'docker pull docker.io/library/ubuntu' 'FROM docker.io/library/ubuntu' \
    'docker run quay.io/prometheus/node-exporter' 'docker run gcr.io/distroless/static' \
    'docker run ubuntu/nginx' 'docker run localhost/alice/viewer' \
    'docker pull registry:5000/library/ubuntu' 'docker compose run alice/viewer' \
    'C:\Users\Default\x' 'C:\Users\Default User\x' 'C:\Users\All Users\x' \
    'crw-rw---- 1 root video 226, 0 Dec 9 10:22 device' > clean.log
  git add clean.log
  run python3 "$checker"
  [ "$status" -eq 0 ] || { printf '%s\n' "$output"; return 1; }
}
