"""PyInstaller entry point: start the engine exactly like `python -m lexi_api`."""

import multiprocessing

from lexi_api.__main__ import main

if __name__ == "__main__":
    multiprocessing.freeze_support()
    main()
