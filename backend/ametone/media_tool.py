"""What every ffmpeg and ffprobe call that reads a music file has before the file's name."""

# The file itself and nothing else: a file made to look like music cannot make them open an address.
FILES_ONLY = ("-protocol_whitelist", "file,pipe")
