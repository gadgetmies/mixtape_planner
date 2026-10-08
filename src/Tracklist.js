import Table from '@material-ui/core/Table'
import TableBody from '@material-ui/core/TableBody'
import TableCell from '@material-ui/core/TableCell'
import TableContainer from '@material-ui/core/TableContainer'
import TableHead from '@material-ui/core/TableHead'
import TableRow from '@material-ui/core/TableRow'
import Paper from '@material-ui/core/Paper'

import { getKeyString } from './lib/keys'
import makeStyles from '@material-ui/core/styles/makeStyles'
import Radio from '@material-ui/core/Radio'
import { Button } from '@material-ui/core'
import { Lock, LockOpen, SwapHoriz } from '@material-ui/icons'

const useStyles = makeStyles({
  root: {
    width: '100%',
  },
  container: {
    maxHeight: 400,
  },
})

export default function Tracklist({
  tracks,
  editing,
  selectedTrackIndex,
  onTrackSelected,
  onLockedChanged,
  onSwapClicked,
}) {
  const classes = useStyles()

  const isResultList = tracks[0].penalty !== undefined
  return (
    <Paper className={classes.root}>
      <TableContainer className={classes.container}>
        <Table stickyHeader size="small">
          <TableHead>
            <TableRow>
              <TableCell>#</TableCell>
              {isResultList ? <TableCell>Lock</TableCell> : null}
              {editing ? <TableCell>Select</TableCell> : null}
              <TableCell>Artist</TableCell>
              <TableCell>Title</TableCell>
              <TableCell>Tempo</TableCell>
              <TableCell>Key</TableCell>
              {tracks[0]
                ? Object.keys(tracks[0].properties).map((propertyName, i) => (
                    <TableCell key={i}>{propertyName.replace(/^./, propertyName[0].toUpperCase())}</TableCell>
                  ))
                : null}
              {isResultList ? (
                <>
                  <TableCell>Penalty</TableCell>
                  <TableCell>Swap</TableCell>
                </>
              ) : null}
            </TableRow>
          </TableHead>
          <TableBody>
            {tracks.map((track, i) => (
              <TableRow key={i}>
                <TableCell>{track.position + 1}</TableCell>
                {isResultList ? (
                  <TableCell>
                    <Button
                      size="small"
                      color="primary"
                      variant="contained"
                      onClick={() => onLockedChanged(i)}
                      startIcon={track.locked ? <Lock /> : <LockOpen />}
                    >
                      {track.locked ? 'Unlock' : 'Lock'}
                    </Button>
                  </TableCell>
                ) : null}
                {editing ? (
                  <TableCell key="select">
                    <Radio checked={selectedTrackIndex === i} onChange={() => onTrackSelected(i)} />
                  </TableCell>
                ) : null}
                <TableCell>{track.artist}</TableCell>
                <TableCell>{track.title}</TableCell>
                <TableCell>{parseInt(track.tempo)}</TableCell>
                <TableCell>{getKeyString(track.keyNumber, track.isMinor)}</TableCell>
                {Object.values(track.properties).map((property) => (
                  <TableCell key={property}>{property}</TableCell>
                ))}
                {isResultList ? (
                  <>
                    <TableCell>{track.penalty.toFixed(2)}</TableCell>
                    <TableCell>
                      <Button
                        size="small"
                        color="primary"
                        variant="contained"
                        startIcon={<SwapHoriz />}
                        disabled={track.locked}
                        onClick={() => onSwapClicked(i)}
                      >
                        Swap
                      </Button>
                    </TableCell>
                  </>
                ) : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Paper>
  )
}
