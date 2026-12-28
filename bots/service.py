"""Runs `offline-protocol-service` for as long as our parent holds stdin open.

A trainer that is killed outright cannot stop its service. Without this the
service would go on advertising a trainer nobody is playing.
"""

import os
import signal
import sys
import threading
import time

from offline_protocol_sdk.local_api.cli import main


def leave_with_parent() -> None:
    while os.read(0, 4096):
        pass
    os.kill(os.getpid(), signal.SIGTERM)
    time.sleep(10)
    os._exit(1)


threading.Thread(target=leave_with_parent, daemon=True).start()
sys.exit(main())
