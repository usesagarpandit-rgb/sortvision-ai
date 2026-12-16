# Application screenshots

![Operations dashboard](dashboard.png)

![Classifier result for a held-out cardboard image](classifier.png)

![Virtual sorting cell](simulation.png)

The captures use a real held-out RealWaste image classified by the local checkpoint. The source image and attribution are in the [samples directory](../../samples/README.md).

To refresh the captures, set `SORTVISION_SCREENSHOTS=1` and run the Playwright suite against the local application. A trained checkpoint and prepared samples let the suite capture the classification result and a real routing cycle.
