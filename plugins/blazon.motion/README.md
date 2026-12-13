# blazon.motion

The plugin blazon ships to render brand motion video from a brand's tokens and logo: five templates (a logo glint, a logo sting, a title card, a lower third and a social video for feeds) as MP4 and as WebM with an alpha channel. It fills the `build` role and needs Node, a Chrome (`BLAZON_CHROME`, or the Google Chrome installed on the computer) and ffmpeg (`BLAZON_FFMPEG`, or `ffmpeg` on `PATH`; blazon never downloads one). Its options, the findings it returns and an example are in the plugins chapter of the manual, "Motion".

The source is `src/shipped/motion/`, and `npm run build` (`npm run build:plugins`) bundles it, with the blazon code it uses, into `bin/blazon-blazon.motion.🔌`, the one file that holds the plugin's code and that `plugins/shipped.lock` pins. The program loads `playwright-core` from `node_modules` when it runs; that is outside the pin.
