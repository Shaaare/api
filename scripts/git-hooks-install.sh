SCRIPT_DIR=$(dirname "$0")

cp $SCRIPT_DIR/git-hooks/pre-commit .git/hooks/pre-commit
chmod +x .git/hooks/pre-commit