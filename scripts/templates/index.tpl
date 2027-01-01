<!DOCTYPE html>
<html lang="{{lang}}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="icon" href="/assets/ura.ico" type="image/x-icon" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;600&display=swap" />
  <title>{{title}}</title>
{{styles}}
</head>
<body>
  <div id="root"></div>
  <script type="importmap">
    {
      "imports": {
        "ura": "/ura/code.js",
        "src/ura/code": "/ura/code.js",
        "@/": "/",
        "assets": "../../assets/",
        "module/": "../../module/",
        "node_modules/": "/node_modules/"
      }
    }
  </script>
  <script>
    window.mode = "{{mode}}"
  </script>
  <script type="module" src="/.ura/main.js"></script>
</body>
</html>
