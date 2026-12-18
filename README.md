# Student Attendance Mobile

A mobile attendance client with authentication context, attendance history and a location screen.

## Start here

[Open `screens`](screens)

Follow the [authentication context](context/AuthContext.js) into the history and location screens. The [companion API](https://github.com/gumelarakhirul/presensi-api) handles student and attendance records.

## Test the location screen

Use a development device and a test backend. Check `BASE_URL` in [LocationScreen.js](screens/LocationScreen.js) before sharing coordinates. The screen appends `/locate` to the attendance API base. Use a trusted test environment and synthetic locations when possible.

| Check | Expected behavior |
| --- | --- |
| Deny foreground location permission | The app displays `Permission ditolak` and stops loading. Restore permission before the next test. |
| Grant permission with location services on | The initial selection uses the device coordinates. |
| Open **Choose Location**, tap a point and confirm | The latitude and longitude reflect the selected marker. |
| Use the location pin to reset the marker | The selection returns to the originally captured position. |
| Select **Check My Location** | The client sends numeric `lat` and `lng` fields to `POST /api/presensi/locate`. Expect plain text `IN AREA` or `OUT AREA`. |

If the server is unreachable, the current implementation logs an API error. The previous status can remain visible. Check the development console and repeat the request after reconnecting. Do not treat the displayed status as a new result until a response arrives.

## Local setup

Check [package.json](package.json) for runtime requirements and available scripts. With Node.js and npm installed, run the following from the repository root.

```sh
npm ci
npm run
```

Choose the development script listed for your environment.
