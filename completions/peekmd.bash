# bash completion for peekmd
# Install: source completions/peekmd.bash (or copy to /etc/bash_completion.d/)

_peekmd() {
  local cur prev
  cur="${COMP_WORDS[COMP_CWORD]}"
  prev="${COMP_WORDS[COMP_CWORD - 1]}"

  if [[ "$prev" == "-p" || "$prev" == "--port" ]]; then
    return 0
  fi

  if [[ "$cur" == -* ]]; then
    COMPREPLY=($(compgen -W "-p --port --no-open --no-browser -v --version -h --help" -- "$cur"))
  else
    COMPREPLY=($(compgen -f -X '!*.@(md|markdown|mdown)' -- "$cur"))
  fi
}

complete -F _peekmd peekmd
