const { s16, f32, sqrtf, sins, coss, atan2s, approach_s32, approach_f32 } = require("./math.js")
const { Surface } = require("./surface.js")
const step = require("./step.js")
const Mario = require("./mario.js")

function act_walking(m) {
	if (check_common_moving_cancels(m)) {
		return true
	}

	if (should_begin_sliding(m)) {
		return set_mario_action(m, Mario.ACT_BEGIN_SLIDING, 0)
	}

	if (m.input & Mario.INPUT_FIRST_PERSON) {
		return begin_braking_action(m)
	}

	if (m.input & Mario.INPUT_A_PRESSED) {
		return set_jump_from_landing(m)
	}

	if (check_ground_dive_or_punch(m)) {
		return true
	}

	if (m.input & Mario.INPUT_UNKNOWN_5) {
		return begin_braking_action(m)
	}

	if (analog_stick_held_back(m) && m.forwardVel >= 16) {
		return set_mario_action(m, Mario.ACT_TURNING_AROUND, 0)
	}

	if (m.input & Mario.INPUT_Z_PRESSED) {
		return set_mario_action(m, Mario.ACT_CROUCH_SLIDE, 0)
	}

	m.actionState = 0

	let startPos = m.pos.slice()
	update_walking_speed(m)

	switch (step.perform_ground_step(m)) {
		case Mario.GROUND_STEP_LEFT_GROUND:
			set_mario_action(m, Mario.ACT_FREEFALL, 0)
			break

		case Mario.GROUND_STEP_NONE:
			break

		case Mario.GROUND_STEP_HIT_WALL:
			push_or_sidle_wall(m, startPos)
			m.actionTimer = 0
			break
	}

	//check_ledge_climb_down(m)
	return false
}

function act_decelerating(m) {
	if (!(m.input & Mario.INPUT_FIRST_PERSON)) {
		if (should_begin_sliding(m)) {
			return set_mario_action(m, Mario.ACT_BEGIN_SLIDING, 0)
		}

		if (m.input & Mario.INPUT_A_PRESSED) {
			return set_jump_from_landing(m)
		}

		if (check_ground_dive_or_punch(m)) {
			return true
		}

		if (m.input & Mario.INPUT_NONZERO_ANALOG) {
			return set_mario_action(m, Mario.ACT_WALKING, 0)
		}

		if (m.input & INPUT_Z_PRESSED) {
			return set_mario_action(m, Mario.ACT_CROUCH_SLIDE, 0)
		}
	}

	if (update_decelerating_speed(m)) {
		return set_mario_action(m, Mario.ACT_IDLE, 0)
	}

	let floorClass = m.get_floor_class()

	switch (step.perform_ground_step(m)) {
		case Mario.GROUND_STEP_LEFT_GROUND:
			set_mario_action(m, Mario.ACT_FREEFALL, 0)
			break

		case Mario.GROUND_STEP_HIT_WALL:
			if (floorClass == Surface.SURFACE_CLASS_VERY_SLIPPERY) {
				m.bonk_reflection(true)
			} else {
				m.set_forward_vel(0)
			}

			break
	}

	return false
}

function act_standing_against_wall(m) {
	if (m.input & (Mario.INPUT_NONZERO_ANALOG | Mario.INPUT_A_PRESSED | Mario.INPUT_OFF_FLOOR | Mario.INPUT_ABOVE_SLIDE)) {
		return check_common_action_exits(m)
	}

	if (m.input & Mario.INPUT_FIRST_PERSON) {
		return set_mario_action(m, Mario.ACT_FIRST_PERSON, 0)
	}

	if (m.input & Mario.INPUT_B_PRESSED) {
		return set_mario_action(m, Mario.ACT_PUNCHING, 0)
	}

	stationary_ground_step(m)
	return false
}

function act_idle(m) {
	if (check_common_idle_cancels(m)) {
		return true
	}

	stationary_ground_step(m)
	return false
}

function act_jump(m) {
	if (check_kick_or_dive_in_air(m)) {
		return true
	}

	if (m.input & Mario.INPUT_Z_PRESSED) {
		return set_mario_action(m, Mario.ACT_GROUND_POUND, 0)
	}

	common_air_action_step(m, Mario.ACT_JUMP_LAND, Mario.AIR_STEP_CHECK_LEDGE_GRAB | Mario.AIR_STEP_CHECK_HANG)
	return false
}

function act_dive(m) {
	update_air_without_turn(m)

	switch (step.perform_air_step(m, 0)) {
		case Mario.AIR_STEP_NONE:
			break

		case Mario.AIR_STEP_LANDED:
			if (!check_fall_damage(m, Mario.ACT_HARD_FORWARD_GROUND_KB)) {
				set_mario_action(m, Mario.ACT_DIVE_SLIDE, 0)
			}

			m.faceAngle[0] = 0
			break

		case Mario.AIR_STEP_HIT_WALL:
			m.bonk_reflection(true)
			m.faceAngle[0] = 0

			if (m.vel[1] > 0) {
				m.vel[1] = 0
			}

			set_mario_action(m, Mario.ACT_BACKWARD_AIR_KB, 0)
			break

		case Mario.AIR_STEP_HIT_LAVA_WALL:
			lava_boost_on_wall(m)
			break
	}

	return false
}

function act_dive_slide(m) {
	if (!(m.input & Mario.INPUT_ABOVE_SLIDE) && (m.input & (Mario.INPUT_A_PRESSED | Mario.INPUT_B_PRESSED))) {
		return set_mario_action(m, m.forwardVel > 0 ? Mario.ACT_FORWARD_ROLLOUT : Mario.ACT_BACKWARD_ROLLOUT, 0)
	}

	throw "slidey"
}

function act_forward_rollout(m) {
	if (m.actionState == 0) {
		m.vel[1] = 30
		m.actionState = 1
	}

	update_air_without_turn(m)

	switch (step.perform_air_step(m, 0)) {
		case Mario.AIR_STEP_NONE:
			break

		case Mario.AIR_STEP_LANDED:
			set_mario_action(m, Mario.ACT_FREEFALL_LAND_STOP, 0)
			break

		case Mario.AIR_STEP_HIT_WALL:
			m.set_forward_vel(0)
			break

		case Mario.AIR_STEP_HIT_LAVA_WALL:
			lava_boost_on_wall(m)
			break
	}

	return false
}

function act_freefall_land_stop(m) {
	if (check_common_landing_cancels(m, 0)) {
		return true
	}

	throw "landy"
}

function check_common_landing_cancels(m, action) {
	if (m.input & Mario.INPUT_FIRST_PERSON) {
		return set_mario_action(m, Mario.ACT_IDLE, 0)
	}

	if (m.input & Mario.INPUT_A_PRESSED) {
		if (!action) {
			return set_jump_from_landing(m)
		} else {
			return set_mario_action(m, action, 0)
		}
	}

	if (m.input & (Mario.INPUT_NONZERO_ANALOG | Mario.INPUT_A_PRESSED | Mario.INPUT_OFF_FLOOR | Mario.INPUT_ABOVE_SLIDE)) {
		return check_common_action_exits(m)
	}

	if (m.input & Mario.INPUT_B_PRESSED) {
		return set_mario_action(m, Mario.ACT_PUNCHING, 0)
	}

	return false
}

function common_air_action_step(m, landAction, stepArg) {
	update_air_without_turn(m)

	let stepResult = step.perform_air_step(m, stepArg)

	switch (stepResult) {
		case Mario.AIR_STEP_NONE:
			break

		case Mario.AIR_STEP_LANDED:
			if (!check_fall_damage_or_get_stuck(m, Mario.ACT_HARD_BACKWARD_GROUND_KB)) {
				set_mario_action(m, landAction, 0)
			}

			break

		case Mario.AIR_STEP_HIT_WALL:
			if (m.forwardVel > 16) {
				m.bonk_reflection(false)
				m.faceAngle[1] += 0x8000

				if (m.wall != null) {
					set_mario_action(m, Mario.ACT_AIR_HIT_WALL, 0)
				} else {
					if (m.vel[1] > 0) {
						m.vel[1] = 0
					}

					if (m.forwardVel >= 38) {
						set_mario_action(m, Mario.ACT_BACKWARD_AIR_KB, 0)
					} else {
						if (m.forwardVel > 8) {
							m.set_forward_vel(-8)
						}

						return set_mario_action(m, Mario.ACT_SOFT_BONK, 0)
					}
				}
			} else {
				m.set_forward_vel(0)
			}

			break

		case Mario.AIR_STEP_GRABBED_LEDGE:
			set_mario_action(m, Mario.ACT_LEDGE_GRAB, 0)
			break

		case Mario.AIR_STEP_GRABBED_CEILING:
			set_mario_action(m, Mario.ACT_START_HANGING, 0)
			break

		case Mario.AIR_STEP_HIT_LAVA_WALL:
			lava_boost_on_wall(m)
			break
	}

	return stepResult
}

function check_fall_damage() {
	return false
}

function check_kick_or_dive_in_air(m) {
	if (m.input & Mario.INPUT_B_PRESSED) {
		return set_mario_action(m, m.forwardVel > 28 ? Mario.ACT_DIVE : Mario.ACT_JUMP_KICK, 0)
	}

	return false
}

function update_air_without_turn(m) {
	let sidewaysSpeed = 0
	let dragThreshold = m.action == Mario.ACT_LONG_JUMP ? 48 : 32

	m.forwardVel = approach_f32(m.forwardVel, 0, 0.35, 0.35)

	if (m.input & Mario.INPUT_NONZERO_ANALOG) {
		let intendedDYaw = s16(m.intendedYaw - m.faceAngle[1])
		let intendedMag = m.intendedMag / 32

		m.forwardVel += intendedMag * coss(intendedDYaw) * 1.5
		sidewaysSpeed = intendedMag * sins(intendedDYaw) * 10
	}

	if (m.forwardVel > dragThreshold) {
		m.forwardVel -= 1
	}

	if (m.forwardVel < -16) {
		m.forwardVel += 2
	}

	m.slideVelX = m.forwardVel * sins(m.faceAngle[1])
	m.slideVelZ = m.forwardVel * coss(m.faceAngle[1])

	m.slideVelX += sidewaysSpeed * sins(m.faceAngle[1] + 0x4000)
	m.slideVelZ += sidewaysSpeed * coss(m.faceAngle[1] + 0x4000)

	m.vel[0] = m.slideVelX
	m.vel[2] = m.slideVelZ
}

function check_common_action_exits(m) {
	if (m.input & Mario.INPUT_A_PRESSED) {
		return set_mario_action(m, Mario.ACT_JUMP, 0)
	}

	if (m.input & Mario.INPUT_OFF_FLOOR) {
		return set_mario_action(m, Mario.ACT_FREEFALL, 0)
	}

	if (m.input & Mario.INPUT_NONZERO_ANALOG) {
		return set_mario_action(m, Mario.ACT_WALKING, 0)
	}

	if (m.input & Mario.INPUT_ABOVE_SLIDE) {
		return set_mario_action(m, Mario.ACT_BEGIN_SLIDING, 0)
	}

	return false
}

function check_common_idle_cancels(m) {
	if (m.floor.normal.y < 0.29237169) {
		return m.push_off_steep_floor(Mario.ACT_FREEFALL, 0)
	}

	if (m.input & Mario.INPUT_A_PRESSED) {
		return set_jumping_action(m, Mario.ACT_JUMP, 0)
	}

	if (m.input & Mario.INPUT_OFF_FLOOR) {
		return set_mario_action(m, Mario.ACT_FREEFALL, 0)
	}

	if (m.input & Mario.INPUT_ABOVE_SLIDE) {
		return set_mario_action(m, Mario.ACT_BEGIN_SLIDING, 0)
	}

	if (m.input & Mario.INPUT_FIRST_PERSON) {
		return set_mario_action(m, Mario.ACT_FIRST_PERSON, 0)
	}

	if (m.input & Mario.INPUT_NONZERO_ANALOG) {
		m.faceAngle[1] = m.intendedYaw
		return set_mario_action(m, Mario.ACT_WALKING, 0)
	}

	if (m.input & Mario.INPUT_B_PRESSED) {
		return set_mario_action(m, Mario.ACT_PUNCHING, 0)
	}

	if (m.input & Mario.INPUT_Z_DOWN) {
		return set_mario_action(m, Mario.ACT_START_CROUCHING, 0)
	}

	return false
}

function check_common_moving_cancels(m) {
	return false
}

function check_common_stationary_cancels(m) {
	return false
}

function set_jump_from_landing(m) {
	if (m.floor_is_steep()) {
		set_steep_jump_action(m)
	} else {
		if (m.doubleJumpTimer == 0 || m.squishTimer != 0) {
			set_mario_action(m, Mario.ACT_JUMP, 0)
		} else {
			switch (m.prevAction) {
				case Mario.ACT_JUMP_LAND:
					set_mario_action(m, Mario.ACT_DOUBLE_JUMP, 0)
					break

				case Mario.ACT_FREEFALL_LAND:
					set_mario_action(m, Mario.ACT_DOUBLE_JUMP, 0)
					break

				case Mario.ACT_SIDE_FLIP_LAND_STOP:
					set_mario_action(m, Mario.ACT_DOUBLE_JUMP, 0)
					break

				case Mario.ACT_DOUBLE_JUMP_LAND:
					if (m.forwardVel > 20) {
						set_mario_action(m, Mario.ACT_TRIPLE_JUMP, 0)
					} else {
						set_mario_action(m, Mario.ACT_JUMP, 0)
					}

					break

				default:
					set_mario_action(m, Mario.ACT_JUMP, 0)
					break
			}
		}
	}

	m.doubleJumpTimer = 0
	return true
}

function push_or_sidle_wall(m, startPos) {
	let dx = m.pos[0] - startPos[0]
	let dz = m.pos[2] - startPos[2]
	let movedDistance = sqrtf(dx * dx + dz * dz)

	if (m.forwardVel > 6) {
		m.set_forward_vel(6)
	}

	if (m.wall) {
		let wallAngle = s16(atan2s(m.wall.normal.z, m.wall.normal.x))
		let dWallAngle = s16(wallAngle - m.faceAngle[1])

		if (dWallAngle > -0x71C8 && dWallAngle < 0x71C8) {
			m.actionState = 1
			m.actionArg = s16(wallAngle + 0x8000)
		}
	}
}

function should_begin_sliding(m) {
	if (m.input & Mario.INPUT_ABOVE_SLIDE) {
		if (m.slideTerrain || m.forwardVel <= -1 || m.facing_downhill(false)) {
			return true
		}
	}

	return false
}

function check_ground_dive_or_punch(m) {
	if (m.input & Mario.INPUT_B_PRESSED) {
		if (m.forwardVel >= 29 && m.controller.stickMag > 48) {
			m.vel[1] = 20
			return set_mario_action(m, Mario.ACT_DIVE, 1)
		}

		return set_mario_action(m, Mario.ACT_MOVE_PUNCHING, 0)
	}

	return false
}

function begin_braking_action(m) {
	if (m.actionState == 1) {
		m.faceAngle[1] = m.actionArg
		return set_mario_action(m, Mario.ACT_STANDING_AGAINST_WALL, 0)
	}

	if (m.forwardVel >= 16 && m.floor.normal.y >= 0.17364818) {
		return set_mario_action(m, Mario.ACT_BRAKING, 0)
	}

	return set_mario_action(m, Mario.ACT_DECELERATING, 0)
}

function analog_stick_held_back(m) {
	let intendedDYaw = s16(m.intendedYaw - m.faceAngle[1])
	return intendedDYaw < -0x471C || intendedDYaw > 0x471C
}

function update_decelerating_speed(m) {
	let stopped = false

	if ((m.forwardVel = approach_f32(m.forwardVel, 0, 1, 1)) == 0) {
		stopped = true
	}

	m.set_forward_vel(m.forwardVel)
	return stopped
}

function update_walking_speed(m) {
	let maxTargetSpeed

	if (m.floor.type == Surface.SURFACE_SLOW) {
		maxTargetSpeed = 24
	} else {
		maxTargetSpeed = 32
	}

	let targetSpeed = Math.min(m.intendedMag, maxTargetSpeed)

	if (m.forwardVel <= 0) {
		m.forwardVel += 1.1
	} else if (m.forwardVel <= targetSpeed) {
		m.forwardVel += 1.1 - m.forwardVel / 43
	} else if (m.floor.normal.y >= 0.95) {
		m.forwardVel -= 1
	}

	if (m.forwardVel > 48) {
		m.forwardVel = 48
	}

	m.faceAngle[1] = m.intendedYaw - approach_s32(s16(m.intendedYaw - m.faceAngle[1]), 0, 0x800, 0x800)
	apply_slope_accel(m)
}

function apply_slope_accel(m) {
	let steepness = sqrtf(m.floor.normal.x * m.floor.normal.x + m.floor.normal.z * m.floor.normal.z)
	let floorDYaw = s16(m.floorAngle - m.faceAngle[1])

	if (m.floor_is_slope()) {
		let slopeAccel

		switch (m.get_floor_class()) {
			case Surface.SURFACE_CLASS_VERY_SLIPPERY:
				slopeAccel = 5.3
				break

			case Surface.SURFACE_CLASS_SLIPPERY:
				slopeAccel = 2.7
				break

			default:
				slopeAccel = 1.7
				break

			case Surface.SURFACE_CLASS_NOT_SLIPPERY:
				slopeAccel = 0
				break
		}

		if (floorDYaw > -0x4000 && floorDYaw < 0x4000) {
			m.forwardVel += slopeAccel * steepness
		} else {
			m.forwardVel -= slopeAccel * steepness
		}
	}

	m.slideYaw = m.faceAngle[1]

	m.slideVelX = m.forwardVel * sins(m.faceAngle[1])
	m.slideVelZ = m.forwardVel * coss(m.faceAngle[1])

	m.vel[0] = m.slideVelX
	m.vel[1] = 0
	m.vel[2] = m.slideVelZ
}

function execute_mario_action(m) {
	if (m.action == Mario.ACT_BUTT_SLIDE) {
		return 2
	}

	if (m.action == Mario.ACT_FREEFALL) {
		return 3
	}

	let inLoop = true

	m.update_inputs()

	if (m.floor == null) {
		throw "Error: OoB death"
	}

	while (inLoop) {
		switch (m.action) {
			case Mario.ACT_WALKING: inLoop = act_walking(m); break
			case Mario.ACT_DECELERATING: inLoop = act_decelerating(m); break
			case Mario.ACT_STANDING_AGAINST_WALL: inLoop = act_standing_against_wall(m); break
			case Mario.ACT_IDLE: inLoop = act_idle(m); break
			case Mario.ACT_JUMP: inLoop = act_jump(m); break
			case Mario.ACT_DIVE: inLoop = act_dive(m); break
			case Mario.ACT_DIVE_SLIDE: inLoop = act_dive_slide(m); break
			case Mario.ACT_FORWARD_ROLLOUT: inLoop = act_forward_rollout(m); break
			case Mario.ACT_FREEFALL_LAND_STOP: inLoop = act_freefall_land_stop(m); break
			default: throw `Error: unrecognized action "${Mario.getActionName(m.action)}"`
		}
	}

	return 0
}

function set_mario_action(m, action, actionArg) {
	switch (action) {
		case Mario.ACT_WALKING:
			let floorClass = m.get_floor_class()
			let mag = Math.min(m.intendedMag, 8)

			if (floorClass != Surface.SURFACE_CLASS_VERY_SLIPPERY) {
				if (0 <= m.forwardVel && m.forwardVel < mag) {
					m.forwardVel = mag
				}
			}

			break

		case Mario.ACT_BEGIN_SLIDING:
			if (m.facing_downhill(false)) {
				action = Mario.ACT_BUTT_SLIDE
			} else {
				action = Mario.ACT_STOMACH_SLIDE
			}

			break

		case Mario.ACT_DOUBLE_JUMP:
			m.set_y_vel_based_on_fspeed(52, 0.25)
			m.forwardVel = f32(m.forwardVel * 0.8)
			break

		case Mario.ACT_BACKFLIP:
			m.forwardVel = -16
			m.set_y_vel_based_on_fspeed(62, 0)
			break

		case Mario.ACT_TRIPLE_JUMP:
			m.set_y_vel_based_on_fspeed(69, 0)
			m.forwardVel = f32(m.forwardVel * 0.8)
			break

		case Mario.ACT_FLYING_TRIPLE_JUMP:
			m.set_y_vel_based_on_fspeed(82, 0)
			break

		case Mario.ACT_WATER_JUMP:
		case Mario.ACT_HOLD_WATER_JUMP:
			if (actionArg == 0) {
				m.set_y_vel_based_on_fspeed(42, 0)
			}

			break

		case Mario.ACT_BURNING_JUMP:
			m.vel[1] = 31.5
			m.forwardVel = 8
			break

		case Mario.ACT_RIDING_SHELL_JUMP:
			m.set_y_vel_based_on_fspeed(42, 0.25)
			break

		case Mario.ACT_JUMP:
		case Mario.ACT_HOLD_JUMP:
			m.set_y_vel_based_on_fspeed(42, 0.25)
			m.forwardVel = f32(m.forwardVel * 0.8)
			break

		case Mario.ACT_WALL_KICK_AIR:
		case Mario.ACT_TOP_OF_POLE_JUMP:
			m.set_y_vel_based_on_fspeed(62, 0)

			if (m.forwardVel < 24) {
				m.forwardVel = 24
			}

			m.wallKickTimer = 0
			break

		case Mario.ACT_SIDE_FLIP:
			m.set_y_vel_based_on_fspeed(62, 0)
			m.forwardVel = 8
			m.faceAngle[1] = m.intendedYaw
			break

		case Mario.ACT_STEEP_JUMP:
			m.set_y_vel_based_on_fspeed(42, 0.25)
			m.faceAngle[0] = -0x2000
			break

		case Mario.ACT_LAVA_BOOST:
			m.vel[1] = 84

			if (actionArg == 0) {
				m.forwardVel = 0
			}

			break

		case Mario.ACT_DIVE:
			let forwardVel = m.forwardVel + 15

			if (forwardVel > 48) {
				forwardVel = 48
			}

			m.set_forward_vel(forwardVel)
			break

		case Mario.ACT_LONG_JUMP:
			m.set_y_vel_based_on_fspeed(30, 0)
			m.oMarioLongJumpIsSlow = m.forwardVel <= 16

			m.forwardVel = f32(m.forwardVel * 1.5)

			if (m.forwardVel > 48) {
				m.forwardVel = 48
			}

			break

		case Mario.ACT_SLIDE_KICK:
			m.vel[1] = 12

			if (m.forwardVel < 32) {
				m.forwardVel = 32
			}

			break

		case Mario.ACT_JUMP_KICK:
			m.vel[1] = 20
			break
	}

	if ((action & Mario.ACT_GROUP_MASK) == Mario.ACT_GROUP_AIRBORNE) {
		m.peakHeight = m.pos[1]
		m.flags |= Mario.MARIO_UNKNOWN_08
	}

	m.prevAction = m.action
	m.action = action
	m.actionArg = actionArg
	m.actionState = 0
	m.actionTimer = 0

	return true
}

module.exports = {
	execute_mario_action,
}
